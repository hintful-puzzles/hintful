/**
 * How a board of turned pieces (`play.turns`) is drawn (upstream net.c's
 * `game_redraw`, `draw_tile` and `draw_wires`): each square its wires as one
 * polygon, lit where they are joined to the source and red where they break a
 * rule, a box on a dead end and on the source, the surface of a given under a
 * locked square, the player's side notes and the walls. A turn spins its
 * square, and the win flash spreads from the source along the wires.
 *
 * The squares are drawn over a `(w+2)×(h+2)` grid, one ring wider than the
 * board, so a wall on the outer edge has somewhere to draw its outline. A
 * wrapping board is drawn scrolled by the view's origin.
 *
 * A tile's cache word packs every visible feature of it, so the diff key is
 * that word and the word of notes and marks beside it (docs/rendering.md § "The
 * tile cache and the diff key").
 */

import {
  anticlockwise,
  clockwise,
  D,
  DIRECTIONS,
  dirX,
  dirY,
  L,
  opposite,
  R,
  U,
} from "../board/square-edges.ts";
import { TWO } from "../color/colors.ts";
import {
  cellSurface,
  GRID_DARK,
  givenSurface,
  INK,
  PENCIL_BODY,
  pencilColor,
  surfaceGrid,
} from "../color/palette.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
  rolePalette,
} from "../color/roles.ts";
import type { GameDrawing } from "../contract/game.ts";
import { SQUARE, stepMarks } from "../contract/hint-words.ts";
import type { Color, Point, Rect, Size } from "../contract/types.ts";
import { computeActive, wireDistance } from "../mechanics/wires.ts";
import { hatchPeriod } from "../render/hatch.ts";
import { liveErrors } from "../render/live-errors.ts";
import {
  type PencilIndicatorStyle,
  pencilIndicatorBox,
  pencilIndicatorCanvas,
  pencilIndicatorReach,
  repaintPencilIndicator,
} from "../render/pencil-indicator.ts";
import { NOTHING_TO_CLEAR } from "../render/ring.ts";
import { TileCache } from "../render/tile-cache.ts";
import { WIN_LEAD } from "../render/win-wave.ts";
import { rulesOf } from "./answer.ts";
import type { Clues, FillBoard, FillModule } from "./board.ts";
import { ASKED_WIRE, WIRE_SIDE } from "./marks.ts";
import { bareDrawState, NO_MARGINS } from "./render/bare.ts";
import type { FillDrawState, FillFrame, FillRender } from "./render.ts";
import {
  geometryOfBoard,
  LOCKED,
  NO_WIRE,
  type TurnedGeometry,
  turnedOf,
  turnedValues,
  turnedView,
  WIRE,
} from "./turning.ts";

const PREFERRED_TILE_SIZE = 32;
export const TURN_TIME = 0.13;

/** The surface under a locked tile, lifted: the player has fixed it, as the
 * puzzle fixes a given. */
export const COL_LOCKED = FIRST_GAME_SLOT;
/** The line between two tiles, and the frame. */
const COL_BORDER = FIRST_GAME_SLOT + 1;
const COL_WIRE = FIRST_GAME_SLOT + 2;
const COL_ENDPOINT = FIRST_GAME_SLOT + 3;
export const COL_POWERED = FIRST_GAME_SLOT + 4;
export const COL_WALL = FIRST_GAME_SLOT + 5;
/** The player's side notes and the tile a keyboard note starts from. */
export const COL_PENCIL = FIRST_GAME_SLOT + 6;
/** The notes-mode indicator's pencil. */
const COL_PENCIL_BODY = FIRST_GAME_SLOT + 7;
/** The surface of a tile the player may still turn. */
const COL_CELL = FIRST_GAME_SLOT + 8;

const INDICATOR: PencilIndicatorStyle = {
  background: COL_BACKGROUND,
  body: COL_PENCIL_BODY,
  ink: COL_WIRE,
};

// The keyboard cursor's ring is `COL_CURSOR`: upstream drew it in the locked
// tint, or the board on a locked tile, a tint of the board either way, which
// is the one thing a cursor must not be. The win flash (`COL_FLASH`,
// `COL_FLASH_LEAD`) is on a tile's lit wires.
function colors(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_WIRE] = INK;
  out[COL_POWERED] = TWO[1];
  out[COL_WALL] = GRID_DARK;
  out[COL_ENDPOINT] = TWO[0];
  out[COL_BORDER] = surfaceGrid(background);
  out[COL_CELL] = cellSurface(background);
  out[COL_LOCKED] = givenSurface(background);
  out[COL_PENCIL] = pencilColor(background);
  out[COL_PENCIL_BODY] = PENCIL_BODY;
  return out;
}

/** The width of a line between two tiles. */
export const lineThick = (ts: number): number => Math.floor((ts + 47) / 48);

/** The margin around the board: room for the notes-mode pencil at the
 * top-right, kept on every side so the board stays centered. */
export const boardMargin = (ts: number): number => pencilIndicatorReach(ts);

/** The board and its closing grid line, inside {@link boardMargin}. */
function computeSize(p: { readonly w: number; readonly h: number }, ts: number): Size {
  const lt = lineThick(ts);
  return pencilIndicatorCanvas({ w: ts * p.w + lt, h: ts * p.h + lt }, ts);
}

// The cache word of a tile.
const TILE_WALL_SHIFT = 0; // 4 bits: R U L D
const TILE_CORNER_SHIFT = 4; // 4 bits: RU UL LD DR
const TILE_CURSOR = 1 << 8;
const TILE_WIRE_SHIFT = 9; // 2 bits a side: none, unlit, lit, in error
const TILE_END_SHIFT = 17; // 2 bits: none, unlit, lit, the source
/** A neighbor's wire reaching onto this tile's side, coded as its own are. */
const TILE_ONTO_SHIFT = 19; // 8 bits
const TILE_TURNING = 1 << 27;
const TILE_LOCKED = 1 << 28;
const TILE_FLASH = 1 << 29;
/** With `TILE_FLASH`: the highlight on this tile is its leading edge. */
const TILE_FLASH_LEAD = 1 << 30;

// The word of notes and marks: per side (in `R U L D` order) two bits of note,
// then a bit for the tile a keyboard note starts from.
const NOTE_BITS = 2;
const NOTE_PIN = 1 << 8;
/** Check & Save: a side note the answer contradicts, one bit a side, then a
 * lock it contradicts. */
const MISTAKE_SIDE_SHIFT = 9;
const MISTAKE_TILE = 1 << 13;
/** A hint's marks: the tile ringed, outlined or striped; a side, the note a
 * ring places (two bits); a side, a cited note. */
const HINT_RING_TILE = 1 << 14;
const HINT_OUTLINE_TILE = 1 << 15;
const HINT_STRIPES = 1 << 16;
const HINT_RING_SIDE_SHIFT = 17;
const HINT_OUTLINE_SIDE_SHIFT = 25;

interface TurnedDrawState extends FillDrawState {
  readonly w: number;
  readonly h: number;
  /** Per `(w+2)×(h+2)` cell, its cache word and its notes word. */
  readonly tiles: TileCache;
  /** Per-frame scratch for the two words. */
  readonly toDraw: Int32Array;
  readonly notesToDraw: Int32Array;
}

/** `(ix, iy)` turned by `matrix` about `(cx, cy)`, rounded to the pixel. */
function turnedPoint(
  matrix: readonly number[],
  cx: number,
  cy: number,
  ix: number,
  iy: number,
): Point {
  return {
    x: Math.floor(matrix[0] * ix + matrix[2] * iy + cx + 0.5),
    y: Math.floor(matrix[1] * ix + matrix[3] * iy + cy + 0.5),
  };
}

/**
 * Draw the wires of one color pass as a single filled polygon. `bitmap`
 * selects which sides, by their 2-bit code, this pass paints, so the ink base,
 * the lit wires and the wires in error are overlaid polygons.
 */
function drawWires(
  dr: GameDrawing,
  cx: number,
  cy: number,
  radius: number,
  tile: number,
  bitmap: number,
  color: number,
  halfwidth: number,
  matrix: readonly number[],
): void {
  const points: Point[] = [];
  const at = (ix: number, iy: number) => {
    points.push(turnedPoint(matrix, cx, cy, ix, iy));
  };
  let any = false;
  for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
    const code = (tile >> (TILE_WIRE_SHIFT + 2 * dsh)) & 3;
    const cw = clockwise(d);
    const acw = anticlockwise(d);
    at(halfwidth * (dirX(d) + dirX(cw)), halfwidth * (dirY(d) + dirY(cw)));
    if (bitmap & (1 << code)) {
      const ox = radius * dirX(d);
      const oy = radius * dirY(d);
      at(ox + halfwidth * dirX(cw), oy + halfwidth * dirY(cw));
      at(ox + halfwidth * dirX(acw), oy + halfwidth * dirY(acw));
      any = true;
    }
  }
  if (any) dr.drawPolygon(points, color, color);
}

function drawTile(
  dr: GameDrawing,
  ds: TurnedDrawState,
  x: number,
  y: number,
  tile: number,
  notes: number,
  angle: number,
): void {
  const ts = ds.tileSize;
  const lt = lineThick(ts);
  const borderBr = Math.floor(lt / 2);
  const borderTl = lt - borderBr;
  const wallOutline = Math.floor((lt + 1) / 2);
  // A lit or looped wire is as wide in its color as a plain wire is in ink,
  // inside the thinnest rim that closes it: the state is the wire, and a core
  // between two heavy borders left a pixel of it on a small board.
  const wireHalf = 2 * lt - 1;
  // The win flash lights the lit wires and leaves the tile, as a track
  // lights (owner, 2026-11-12). A lit wire is the body's yellow already, so a
  // flashed one is wider as well, and the band shows under either tone.
  const flash = !(tile & TILE_FLASH)
    ? -1
    : tile & TILE_FLASH_LEAD
      ? COL_FLASH_LEAD
      : COL_FLASH;
  const swell = flash < 0 ? 0 : lt;
  const liveRim = wireHalf + 1;

  const m = boardMargin(ts);
  const tx = m + ts * x + borderBr;
  const ty = m + ts * y + borderBr;

  // Clip to the tile, tightened when drawing just outside the grid.
  let clipx = tx;
  let clipX = tx + ts;
  let clipy = ty;
  let clipY = ty + ts;
  if (x === -1) clipx = clipX - borderBr - wallOutline;
  else if (x === ds.w) clipX = clipx + borderTl + wallOutline;
  if (y === -1) clipy = clipY - borderBr - wallOutline;
  else if (y === ds.h) clipY = clipy + borderTl + wallOutline;
  const clipw = clipX - clipx;
  const cliph = clipY - clipy;
  dr.clip({ x: clipx, y: clipy, w: clipw, h: cliph });

  // The ring outside the grid is board: only a wall's outline lands on it.
  const onBoard = x >= 0 && x < ds.w && y >= 0 && y < ds.h;
  const bg = !onBoard ? COL_BACKGROUND : tile & TILE_LOCKED ? COL_LOCKED : COL_CELL;
  dr.drawRect({ x: clipx, y: clipy, w: clipw, h: cliph }, bg);

  // Grid lines.
  const gridl = x === -1 ? tx + ts - borderBr : tx;
  const gridr = x === ds.w ? tx + borderTl : tx + ts;
  const gridu = y === -1 ? ty + ts - borderBr : ty;
  const gridd = y === ds.h ? ty + borderTl : ty + ts;
  if (x >= 0)
    dr.drawRect({ x: tx, y: gridu, w: borderTl, h: gridd - gridu }, COL_BORDER);
  if (y >= 0)
    dr.drawRect({ x: gridl, y: ty, w: gridr - gridl, h: borderTl }, COL_BORDER);
  if (x < ds.w)
    dr.drawRect(
      { x: tx + ts - borderBr, y: gridu, w: borderBr, h: gridd - gridu },
      COL_BORDER,
    );
  if (y < ds.h)
    dr.drawRect(
      { x: gridl, y: ty + ts - borderBr, w: gridr - gridl, h: borderBr },
      COL_BORDER,
    );

  // The tiles a hint's loop runs through, or its turning would seal off:
  // hatched under the wires, which stay readable over it.
  if (notes & HINT_STRIPES)
    dr.drawHatch({ x: tx, y: ty, w: ts, h: ts }, hatchPeriod(ts));

  /** An inset ring of width `lt`, `inset` in from the tile's edge. */
  const insetRing = (inset: number, color: number) => {
    const box = (by: number): Rect => ({
      x: tx + by,
      y: ty + by,
      w: ts - 2 * by,
      h: ts - 2 * by,
    });
    dr.drawRect(box(inset), color);
    dr.drawRect(box(inset + lt), bg);
  };
  // The keyboard cursor, and inside it the tile a keyboard note starts from.
  if (tile & TILE_CURSOR) insetRing(Math.floor(ts / 8), COL_CURSOR);
  if (notes & NOTE_PIN) insetRing(Math.floor(ts / 8) + 2 * lt, COL_PENCIL);

  let radius = Math.floor((ts + 1) / 2);
  const cx = tx + radius;
  const cy = ty + radius;
  radius++;

  // A neighbor's wire reaching onto our side, only where our own wire will
  // not overdraw it: we have none there, or we are turning.
  for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
    const code = (tile >> (TILE_ONTO_SHIFT + 2 * dsh)) & 3;
    if (code === 0) continue;
    if (!(tile & TILE_TURNING) && ((tile >> (TILE_WIRE_SHIFT + 2 * dsh)) & 3) !== 0)
      continue;
    for (let pass = 0; pass < 2; pass++) {
      const col =
        pass === 0 || code === 1 ? COL_WIRE : code === 2 ? COL_POWERED : COL_ERROR;
      const halfwidth = pass === 0 && code !== 1 ? liveRim : wireHalf;
      const [rx, rw] =
        dirX(d) < 0
          ? [tx, borderTl]
          : dirX(d) > 0
            ? [tx + ts - borderBr, borderBr]
            : [cx - halfwidth, 2 * halfwidth + 1];
      const [ry, rh] =
        dirY(d) < 0
          ? [ty, borderTl]
          : dirY(d) > 0
            ? [ty + ts - borderBr, borderBr]
            : [cy - halfwidth, 2 * halfwidth + 1];
      dr.drawRect({ x: rx, y: ry, w: rw, h: rh }, col);
    }
  }

  // The turn of the tile's contents.
  const matrix = [1, 0, 0, 1];
  if (tile & TILE_TURNING) {
    matrix[0] = Math.cos((angle * Math.PI) / 180);
    matrix[2] = Math.sin((angle * Math.PI) / 180);
  }
  matrix[3] = matrix[0];
  matrix[1] = -matrix[2];

  // Wires: the ink of a plain wire and the rim of a lit or looped one, then
  // those two in their colors.
  drawWires(dr, cx, cy, radius, tile, 0x2, COL_WIRE, wireHalf, matrix);
  drawWires(dr, cx, cy, radius, tile, 0xc, COL_WIRE, liveRim + swell, matrix);
  const litColor = flash < 0 ? COL_POWERED : flash;
  drawWires(dr, cx, cy, radius, tile, 0x4, litColor, wireHalf + swell, matrix);
  drawWires(dr, cx, cy, radius, tile, 0x8, COL_ERROR, wireHalf, matrix);

  // The box of a dead end or the source: an outline pass, then the fill.
  const end = (tile >> TILE_END_SHIFT) & 3;
  if (end) {
    for (let pass = 0; pass < 2; pass++) {
      const boxr = ts * 0.24 + (pass === 0 ? lt - 1 : 0);
      const col =
        pass === 0 || end === 3 ? COL_WIRE : end === 2 ? litColor : COL_ENDPOINT;
      const corners = [
        [+1, +1],
        [+1, -1],
        [-1, -1],
        [-1, +1],
      ];
      const points = corners.map(([sx, sy]) =>
        turnedPoint(matrix, cx, cy, boxr * sx, boxr * sy),
      );
      dr.drawPolygon(points, col, COL_WIRE);
    }
  }

  // The player's side notes, over the wires: a pencil stub across the side
  // for "a wire crosses here", a pencil × on it for "none does", two shapes,
  // since a stub across one side and a bar along another would both be a
  // short line. The mark straddles the side, so each tile draws the half
  // inside its own clip.
  const sideMiddle = (d: number): Point => ({
    x: dirX(d) > 0 ? tx + ts : dirX(d) < 0 ? tx : cx,
    y: dirY(d) > 0 ? ty + ts : dirY(d) < 0 ? ty : cy,
  });
  const stubReach = Math.floor(ts * 0.22);
  const stubHalf = 2 * lt;
  const crossReach = Math.floor(ts * 0.12);
  /** The pixels a note inks on side `d`. */
  const noteBox = (d: number, note: number): Rect => {
    const { x: bx, y: by } = sideMiddle(d);
    if (note === WIRE) {
      const [hx, hy] = dirX(d) !== 0 ? [stubReach, stubHalf] : [stubHalf, stubReach];
      return { x: bx - hx, y: by - hy, w: 2 * hx + 1, h: 2 * hy + 1 };
    }
    const r = crossReach + lt;
    return { x: bx - r, y: by - r, w: 2 * r, h: 2 * r };
  };
  const drawNote = (d: number, note: number, col: number) => {
    const { x: bx, y: by } = sideMiddle(d);
    if (note === WIRE) {
      dr.drawRect(noteBox(d, note), col);
    } else {
      const r = crossReach;
      dr.drawLine({ x: bx - r, y: by - r }, { x: bx + r, y: by + r }, col, 2 * lt);
      dr.drawLine({ x: bx - r, y: by + r }, { x: bx + r, y: by - r }, col, 2 * lt);
    }
  };
  const ringThickness = Math.max(2, lt * 2);
  for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
    // The note a hint places: ringed, with the shape it will have inside.
    // Both tiles of the side draw the same ring, each the half in its clip.
    const placing = (notes >> (HINT_RING_SIDE_SHIFT + 2 * dsh)) & 3;
    if (placing) {
      const room = 2 * ringThickness;
      const box = noteBox(d, placing);
      dr.drawRing(
        { x: box.x - room, y: box.y - room, w: box.w + 2 * room, h: box.h + 2 * room },
        NOTHING_TO_CLEAR,
        ringThickness,
        { inside: (ink) => drawNote(d, placing, ink) },
      );
      continue;
    }
    const note = (notes >> (dsh * NOTE_BITS)) & 3;
    if (note === 0) continue;
    const col =
      notes & (1 << (MISTAKE_SIDE_SHIFT + dsh))
        ? COL_ERROR
        : notes & (1 << (HINT_OUTLINE_SIDE_SHIFT + dsh))
          ? COL_HINT_OUTLINE
          : COL_PENCIL;
    drawNote(d, note, col);
  }

  // Just inside the tile, the first that applies: a band round a lock the
  // answer contradicts, a ring round the tile a hint turns and locks, or a
  // band round one the hint reasons from.
  const tileBox = { x: tx + lt, y: ty + lt, w: ts - 3 * lt, h: ts - 3 * lt };
  const band = (col: number) => {
    const width = ringThickness;
    dr.drawRect({ ...tileBox, h: width }, col);
    dr.drawRect({ ...tileBox, y: tileBox.y + tileBox.h - width, h: width }, col);
    dr.drawRect({ ...tileBox, w: width }, col);
    dr.drawRect({ ...tileBox, x: tileBox.x + tileBox.w - width, w: width }, col);
  };
  if (notes & MISTAKE_TILE) band(COL_ERROR);
  else if (notes & HINT_RING_TILE)
    dr.drawRing(tileBox, NOTHING_TO_CLEAR, ringThickness);
  else if (notes & HINT_OUTLINE_TILE) band(COL_HINT_OUTLINE);

  // Walls along grid edges: one flat fill, wider than the line between tiles
  // by `wallOutline` on each side, and a join at each corner a wall ends at.
  const btl = borderTl + wallOutline;
  const bbr = borderBr + wallOutline;
  const wall = (bit: number, r: Rect) => {
    if (tile & bit) dr.drawRect(r, COL_WALL);
  };
  wall(L << TILE_WALL_SHIFT, { x: tx, y: ty, w: btl, h: ts });
  wall(R << TILE_WALL_SHIFT, { x: tx + ts - bbr, y: ty, w: bbr, h: ts });
  wall(U << TILE_WALL_SHIFT, { x: tx, y: ty, w: ts, h: btl });
  wall(D << TILE_WALL_SHIFT, { x: tx, y: ty + ts - bbr, w: ts, h: bbr });
  wall(R << TILE_CORNER_SHIFT, { x: tx + ts - bbr, y: ty, w: bbr, h: btl });
  wall(U << TILE_CORNER_SHIFT, { x: tx, y: ty, w: btl, h: btl });
  wall(L << TILE_CORNER_SHIFT, { x: tx, y: ty + ts - bbr, w: btl, h: bbr });
  wall(D << TILE_CORNER_SHIFT, {
    x: tx + ts - bbr,
    y: ty + ts - bbr,
    w: bbr,
    h: bbr,
  });

  dr.unclip();
  dr.drawUpdate({ x: clipx, y: clipy, w: clipw, h: cliph });
}

/** How long a move animates: a turn of one square spins it, and undone spins
 * it back; anything else is instant. */
export function turnAnimLength<C>(a: FillBoard<C>, b: FillBoard<C>, dir = 1): number {
  return turnedOf(dir === -1 ? a : b).spun === null ? 0 : TURN_TIME;
}

/** Each square's walled sides: the dealt walls, and the edge of a grid whose
 * sides do not meet round it. */
export function wallsOf<C>(module: FillModule<C>, b: FillBoard<C>): Uint8Array {
  const g = geometryOfBoard(module, b);
  const kind = module.play?.turns?.wall as string;
  const dealt = b.dealt as Readonly<Record<string, { readonly at: ArrayLike<number> }>>;
  const out = new Uint8Array(b.w * b.h);
  const walled = new Set(Array.from(dealt[kind].at));
  for (let i = 0; i < out.length; i++)
    for (const d of DIRECTIONS) {
      const e = g.sideEdge[i * 16 + d];
      if (e < 0 || walled.has(e)) out[i] |= d;
    }
  return out;
}

/**
 * Each square's wires that show as breaking a rule: the sides a broken rule
 * or clue is at, every side of a square whose own piece is broken, and, with
 * `loops`, the sides of the description's loop rule read on the squares as
 * turned rather than as recorded.
 */
function wiresInError<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
  loops: boolean,
): Uint8Array {
  const turns = module.play?.turns;
  if (turns === undefined) throw new Error("turning: the board turns no pieces");
  const g = geometryOfBoard(module, b);
  const rules = rulesOf(module);
  const live = liveErrors(rules, b);
  const bad = new Uint8Array(g.sp.edges.length);
  bad.set(live.at);
  for (const pair of live.pairs) for (const e of pair) bad[e] = 1;
  for (const byClue of live.clueAt.values())
    for (const at of byClue.values()) for (const e of at) bad[e] = 1;
  if (loops)
    for (const at of liveErrors(rules, b, turnedValues(module, b)).byRule.get(
      turns.loops.rule,
    ) ?? [])
      for (const e of at) bad[e] = 1;

  const out = new Uint8Array(b.w * b.h);
  const pieces = live.clues.get(turns.piece);
  if (pieces !== undefined) {
    const dealt = b.dealt as Readonly<
      Record<string, { readonly at: ArrayLike<number> }>
    >;
    for (const k of pieces) out[dealt[turns.piece].at[k]] = 0xf;
  }
  for (let i = 0; i < out.length; i++)
    for (const d of DIRECTIONS) {
      const e = g.sideEdge[i * 16 + d];
      if (e >= 0 && bad[e]) out[i] |= d;
    }
  return out;
}

/** A square's side `d` as a note's two bits: none, a wire or none. */
const noteOn = (values: ArrayLike<number>, g: TurnedGeometry, i: number, d: number) => {
  const e = g.sideEdge[i * 16 + d];
  if (e < 0) return 0;
  const v = values[e];
  return v === WIRE || v === NO_WIRE ? v : 0;
};

/** A board of turned pieces drawn: the tiles and the notes-mode pencil. */
export function turningRender<C extends Clues<C>>(
  module: FillModule<C>,
): FillRender<C> {
  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame<C>): void => {
    const ds = base as TurnedDrawState;
    const { state: current, prev, dir, ui, animTime, flash, hint, mistakes } = frame;
    let board = current;
    const g = geometryOfBoard(module, board);
    const { w, h } = board;

    // A turn animates the board before it, spinning the one square turned.
    let turning = -1;
    let angle = 0;
    const spun = prev === null ? null : turnedOf(dir === -1 ? prev : current).spun;
    if (prev !== null && animTime < TURN_TIME && spun !== null) {
      turning = spun[0];
      angle = spun[1] * dir * 90 * (animTime / TURN_TIME);
      board = prev;
    }

    const { tiles } = turnedOf(board);
    const view = turnedView(ui);
    const walls = wallsOf(module, board);
    const wires = tiles.map((t) => t & 0xf);
    const source = view.source;
    const active = computeActive(
      w,
      h,
      wires,
      walls,
      source % w,
      Math.floor(source / w),
      1,
    );
    const errors = wiresInError(module, board, view.loops);
    // The win flash spreads from the source: a tile's position is its
    // distance along the wires, and a tile they do not reach is never asked.
    const reach = flash.winning
      ? wireDistance(w, h, wires, walls, source % w, Math.floor(source / w))
      : null;

    const marks = stepMarks(hint);
    const ringTiles = new Set(marks.of("ring", SQUARE));
    const outlineTiles = new Set(marks.of("outline", SQUARE));
    const stripedTiles = new Set(marks.of("stripes", SQUARE));
    const ringSides = new Map(
      marks.of("ring", ASKED_WIRE).map((s) => [s.edge, s.value]),
    );
    const outlineSides = new Set(marks.of("outline", WIRE_SIDE));
    // Check & Save: a locked tile, and each tile's side of a wrong note.
    const wrongTiles = new Set<number>();
    const wrongSides = new Set<number>();
    for (const m of mistakes ?? [])
      if (m.kind === "lock") wrongTiles.add(m.cell);
      else wrongSides.add(m.cell);

    const td = ds.toDraw;
    td.fill(0);
    const nd = ds.notesToDraw;
    nd.fill(0);
    /** The index of view cell `(x, y)` in the caches. */
    const cell = (x: number, y: number): number => (y + 1) * (w + 2) + (x + 1);

    const canvas = computeSize(board, ds.tileSize);
    if (ds.tiles.firstFrame()) {
      dr.drawRect({ x: 0, y: 0, w: canvas.w, h: canvas.h }, COL_BACKGROUND);
      dr.drawUpdate({ x: 0, y: 0, w: canvas.w, h: canvas.h });
    }

    for (let dy = 0; dy < h; dy++) {
      const gy = (dy + view.origin.y) % h;
      for (let dx = 0; dx < w; dx++) {
        const gx = (dx + view.origin.x) % w;
        const i = gy * w + gx;
        const here = cell(dx, dy);
        const t = wires[i];

        for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
          if (walls[i] & d) {
            // The wall on the cells either side of it, and a corner join on
            // the four cells that touch its ends.
            const cw = clockwise(d);
            const acw = anticlockwise(d);
            td[here] |= d << TILE_WALL_SHIFT;
            td[cell(dx + dirX(d), dy + dirY(d))] |= opposite(d) << TILE_WALL_SHIFT;
            td[cell(dx + dirX(acw), dy + dirY(acw))] |= cw << TILE_CORNER_SHIFT;
            td[cell(dx + dirX(acw) + dirX(d), dy + dirY(acw) + dirY(d))] |=
              opposite(d) << TILE_CORNER_SHIFT;
            td[cell(dx + dirX(cw), dy + dirY(cw))] |= d << TILE_CORNER_SHIFT;
            td[cell(dx + dirX(cw) + dirX(d), dy + dirY(cw) + dirY(d))] |=
              acw << TILE_CORNER_SHIFT;
          }
          if (t & d) {
            const code = errors[i] & d ? 3 : active[i] ? 2 : 1;
            td[here] |= code << (TILE_WIRE_SHIFT + dsh * 2);
            if (i !== turning)
              td[cell(dx + dirX(d), dy + dirY(d))] |=
                code << (TILE_ONTO_SHIFT + (dsh ^ 2) * 2);
          }
        }

        if (ui.cursor.visible && gx === ui.cursor.x && gy === ui.cursor.y)
          td[here] |= TILE_CURSOR;

        let notes = 0;
        for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
          const e = g.sideEdge[i * 16 + d];
          if (e < 0) continue;
          if (!(walls[i] & d))
            notes |= noteOn(board.values, g, i, d) << (dsh * NOTE_BITS);
          if (wrongSides.has(e)) notes |= 1 << (MISTAKE_SIDE_SHIFT + dsh);
          notes |= (ringSides.get(e) ?? 0) << (HINT_RING_SIDE_SHIFT + 2 * dsh);
          if (outlineSides.has(e)) notes |= 1 << (HINT_OUTLINE_SIDE_SHIFT + dsh);
        }
        if (wrongTiles.has(i)) notes |= MISTAKE_TILE;
        if (ringTiles.has(i)) notes |= HINT_RING_TILE;
        if (outlineTiles.has(i)) notes |= HINT_OUTLINE_TILE;
        if (stripedTiles.has(i)) notes |= HINT_STRIPES;
        if (ui.pencilMode && ui.pin === i) notes |= NOTE_PIN;
        nd[here] = notes;

        if (i === turning) td[here] |= TILE_TURNING;
        if (i === source) td[here] |= 3 << TILE_END_SHIFT;
        else if (DIRECTIONS.includes(t))
          // A tile with a single wire is a dead end.
          td[here] |= (active[i] ? 2 : 1) << TILE_END_SHIFT;
        if (tiles[i] & LOCKED) td[here] |= TILE_LOCKED;
        if (reach !== null && reach[i] >= 0) {
          const tone = flash.win(reach[i]);
          if (tone)
            td[here] |= tone === WIN_LEAD ? TILE_FLASH | TILE_FLASH_LEAD : TILE_FLASH;
        }
      }
    }

    // Every tile that differs from last time, and any turning or just turned,
    // since its angle changes every frame.
    for (let dy = -1; dy < h + 1; dy++) {
      for (let dx = -1; dx < w + 1; dx++) {
        const i = cell(dx, dy);
        const word = td[i];
        const wasTurning = ds.tiles.shown(i) & TILE_TURNING;
        if (ds.tiles.changed(i, word, nd[i]) || (wasTurning | word) & TILE_TURNING)
          drawTile(dr, ds, dx, dy, word, nd[i], angle);
      }
    }

    repaintPencilIndicator(
      dr,
      ds,
      ui.pencilMode ?? false,
      pencilIndicatorBox(canvas, ds.tileSize),
      INDICATOR,
    );
  };

  return {
    ...NO_MARGINS,
    preferredTileSize: PREFERRED_TILE_SIZE,
    origin: (ts) => boardMargin(ts) + lineThick(ts),
    gap: () => 0,
    computeSize,
    colors,
    newDrawState: (board, tileSize) => {
      const cells = (board.w + 2) * (board.h + 2);
      const ds: TurnedDrawState = {
        ...bareDrawState(tileSize, new TileCache(cells, { words: 2 })),
        w: board.w,
        h: board.h,
        toDraw: new Int32Array(cells),
        notesToDraw: new Int32Array(cells),
      };
      return ds;
    },
    keySwatch: () => null,
    redraw,
  };
}
