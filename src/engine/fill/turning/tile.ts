/**
 * One square of a board of turned pieces (`play.turns`), drawn (upstream
 * net.c's `draw_tile` and `draw_wires`): the color slots it is drawn in,
 * the cache word that packs every visible feature of it, and the drawing of
 * that word, its wires, ends, notes, marks and walls.
 *
 * A tile's cache word packs every visible feature of it, so the diff key is
 * that word and the word of notes and marks beside it (docs/rendering.md § "The
 * tile cache and the diff key").
 */

import {
  anticlockwise,
  clockwise,
  D,
  dirX,
  dirY,
  L,
  R,
  U,
} from "../../board/square-edges.ts";
import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
  FIRST_GAME_SLOT,
} from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Point, Rect } from "../../contract/types.ts";
import { hatchPeriod } from "../../render/hatch.ts";
import type { PencilIndicatorCache } from "../../render/pencil-indicator.ts";
import { pencilIndicatorReach } from "../../render/pencil-indicator.ts";
import { NOTHING_TO_CLEAR } from "../../render/ring.ts";
import type { TileCache } from "../../render/tile-cache.ts";
import type { FillDrawState } from "../render.ts";
import { WIRE } from "./turning.ts";

/** The surface under a locked tile, lifted: the player has fixed it, as the
 * puzzle fixes a given. */
export const COL_LOCKED = FIRST_GAME_SLOT;
/** The line between two tiles, and the frame. */
export const COL_BORDER = FIRST_GAME_SLOT + 1;
export const COL_WIRE = FIRST_GAME_SLOT + 2;
export const COL_ENDPOINT = FIRST_GAME_SLOT + 3;
export const COL_POWERED = FIRST_GAME_SLOT + 4;
export const COL_WALL = FIRST_GAME_SLOT + 5;
/** The player's side notes and the tile a keyboard note starts from. */
export const COL_PENCIL = FIRST_GAME_SLOT + 6;
/** The notes-mode indicator's pencil. */
export const COL_PENCIL_BODY = FIRST_GAME_SLOT + 7;
/** The surface of a tile the player may still turn. */
export const COL_CELL = FIRST_GAME_SLOT + 8;

/** The width of a line between two tiles. */
export const lineThick = (ts: number): number => Math.floor((ts + 47) / 48);

/** The margin around the board: room for the notes-mode pencil at the
 * top-right, kept on every side so the board stays centered. */
export const boardMargin = (ts: number): number => pencilIndicatorReach(ts);

// The cache word of a tile.
export const TILE_WALL_SHIFT = 0; // 4 bits: R U L D
export const TILE_CORNER_SHIFT = 4; // 4 bits: RU UL LD DR
export const TILE_CURSOR = 1 << 8;
export const TILE_WIRE_SHIFT = 9; // 2 bits a side: none, unlit, lit, in error
export const TILE_END_SHIFT = 17; // 2 bits: none, unlit, lit, the source
/** A neighbor's wire reaching onto this tile's side, coded as its own are. */
export const TILE_ONTO_SHIFT = 19; // 8 bits
export const TILE_TURNING = 1 << 27;
export const TILE_LOCKED = 1 << 28;
export const TILE_FLASH = 1 << 29;
/** With `TILE_FLASH`: the highlight on this tile is its leading edge. */
export const TILE_FLASH_LEAD = 1 << 30;

// The word of notes and marks: per side (in `R U L D` order) two bits of note,
// then a bit for the tile a keyboard note starts from.
export const NOTE_BITS = 2;
export const NOTE_PIN = 1 << 8;
/** Check & Save: a side note the answer contradicts, one bit a side, then a
 * lock it contradicts. */
export const MISTAKE_SIDE_SHIFT = 9;
export const MISTAKE_TILE = 1 << 13;
/** A hint's marks: the tile ringed, outlined or striped; a side, the note a
 * ring places (two bits); a side, a cited note. */
export const HINT_RING_TILE = 1 << 14;
export const HINT_OUTLINE_TILE = 1 << 15;
export const HINT_STRIPES = 1 << 16;
export const HINT_RING_SIDE_SHIFT = 17;
export const HINT_OUTLINE_SIDE_SHIFT = 25;

export interface TurnedDrawState extends FillDrawState, PencilIndicatorCache {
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
  t: TileAt,
  turned: { readonly radius: number; readonly matrix: readonly number[] },
  bitmap: number,
  color: number,
  halfwidth: number,
): void {
  const { dr, cx, cy, tile } = t;
  const { radius, matrix } = turned;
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

/** One tile as `drawTile` paints it: where it is, its borders' widths, and
 * what it shows. */
interface TileAt {
  readonly dr: GameDrawing;
  readonly ds: TurnedDrawState;
  readonly x: number;
  readonly y: number;
  readonly tile: number;
  readonly notes: number;
  readonly ts: number;
  /** A line's thickness. */
  readonly lt: number;
  readonly borderBr: number;
  readonly borderTl: number;
  readonly wallOutline: number;
  /** The tile's top left, inside the line before it. */
  readonly tx: number;
  readonly ty: number;
  /** Its middle, which its wires turn about. */
  readonly cx: number;
  readonly cy: number;
  /** A plain wire's half width, and a lit or looped one's rim's. */
  readonly wireHalf: number;
  readonly liveRim: number;
  /** The tile's ground. */
  readonly bg: number;
}

export function drawTile(
  dr: GameDrawing,
  ds: TurnedDrawState,
  at: Point,
  tile: number,
  notes: number,
  angle: number,
): void {
  const t = tileAt(dr, ds, at, tile, notes);
  const clip = tileClip(t);
  dr.clip(clip);
  dr.drawRect(clip, t.bg);
  drawGridLines(t);

  // The tiles a hint's loop runs through, or its turning would seal off:
  // hatched under the wires, which stay readable over it.
  if (notes & HINT_STRIPES)
    dr.drawHatch({ x: t.tx, y: t.ty, w: t.ts, h: t.ts }, hatchPeriod(t.ts));

  drawInsetRings(t);
  drawOnto(t);
  drawTurned(t, angle);
  const ringThickness = Math.max(2, t.lt * 2);
  drawSideNotes(t, ringThickness);
  drawTileMark(t, ringThickness);
  drawWalls(t);

  dr.unclip();
  dr.drawUpdate(clip);
}

/** The geometry and ground of the tile at `at`. */
function tileAt(
  dr: GameDrawing,
  ds: TurnedDrawState,
  { x, y }: Point,
  tile: number,
  notes: number,
): TileAt {
  const ts = ds.tileSize;
  const lt = lineThick(ts);
  const borderBr = Math.floor(lt / 2);
  const m = boardMargin(ts);
  const tx = m + ts * x + borderBr;
  const ty = m + ts * y + borderBr;
  // The ring outside the grid is board: only a wall's outline lands on it.
  const onBoard = x >= 0 && x < ds.w && y >= 0 && y < ds.h;
  const bg = !onBoard ? COL_BACKGROUND : tile & TILE_LOCKED ? COL_LOCKED : COL_CELL;
  const radius = Math.floor((ts + 1) / 2);
  // A lit or looped wire is as wide in its color as a plain wire is in ink,
  // inside the thinnest rim that closes it: the state is the wire, and a core
  // between two heavy borders left a pixel of it on a small board.
  const wireHalf = 2 * lt - 1;
  return {
    dr,
    ds,
    x,
    y,
    tile,
    notes,
    ts,
    lt,
    borderBr,
    borderTl: lt - borderBr,
    wallOutline: Math.floor((lt + 1) / 2),
    tx,
    ty,
    cx: tx + radius,
    cy: ty + radius,
    wireHalf,
    liveRim: wireHalf + 1,
    bg,
  };
}

/** The keyboard cursor, and inside it the tile a keyboard note starts from. */
function drawInsetRings({ dr, tile, notes, ts, lt, tx, ty, bg }: TileAt): void {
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
  if (tile & TILE_CURSOR) insetRing(Math.floor(ts / 8), COL_CURSOR);
  if (notes & NOTE_PIN) insetRing(Math.floor(ts / 8) + 2 * lt, COL_PENCIL);
}

/** The tile's wires and its end, turned by `angle` where it is turning. */
function drawTurned(t: TileAt, angle: number): void {
  const { tile, lt, wireHalf } = t;
  // The win flash lights the lit wires and leaves the tile, as a track
  // lights (owner, 2026-11-12). A lit wire is the body's yellow already, so a
  // flashed one is wider as well, and the band shows under either tone.
  const flash = !(tile & TILE_FLASH)
    ? -1
    : tile & TILE_FLASH_LEAD
      ? COL_FLASH_LEAD
      : COL_FLASH;
  const swell = flash < 0 ? 0 : lt;
  const radius = Math.floor((t.ts + 1) / 2) + 1;
  const matrix = [1, 0, 0, 1];
  if (tile & TILE_TURNING) {
    matrix[0] = Math.cos((angle * Math.PI) / 180);
    matrix[2] = Math.sin((angle * Math.PI) / 180);
  }
  matrix[3] = matrix[0];
  matrix[1] = -matrix[2];

  // Wires: the ink of a plain wire and the rim of a lit or looped one, then
  // those two in their colors.
  const { liveRim } = t;
  const turned = { radius, matrix };
  drawWires(t, turned, 0x2, COL_WIRE, wireHalf);
  drawWires(t, turned, 0xc, COL_WIRE, liveRim + swell);
  const litColor = flash < 0 ? COL_POWERED : flash;
  drawWires(t, turned, 0x4, litColor, wireHalf + swell);
  drawWires(t, turned, 0x8, COL_ERROR, wireHalf);
  drawEnd(t, matrix, litColor);
}

/** The tile's clip, tightened to a wall's outline just outside the grid. */
function tileClip({
  ds,
  x,
  y,
  tx,
  ty,
  ts,
  borderBr,
  borderTl,
  wallOutline,
}: TileAt): Rect {
  let clipx = tx;
  let clipX = tx + ts;
  let clipy = ty;
  let clipY = ty + ts;
  if (x === -1) clipx = clipX - borderBr - wallOutline;
  else if (x === ds.w) clipX = clipx + borderTl + wallOutline;
  if (y === -1) clipy = clipY - borderBr - wallOutline;
  else if (y === ds.h) clipY = clipy + borderTl + wallOutline;
  return { x: clipx, y: clipy, w: clipX - clipx, h: clipY - clipy };
}

/** The lines between tiles, on the sides this tile has. */
function drawGridLines({ dr, ds, x, y, ts, tx, ty, borderBr, borderTl }: TileAt): void {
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
}

/** A neighbor's wire reaching onto our side, only where our own wire will
 * not overdraw it: we have none there, or we are turning. */
function drawOnto({
  dr,
  tile,
  ts,
  tx,
  ty,
  cx,
  cy,
  borderBr,
  borderTl,
  wireHalf,
  liveRim,
}: TileAt): void {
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
}

/** The box of a dead end or the source: an outline pass, then the fill. */
function drawEnd(
  { dr, tile, ts, lt, cx, cy }: TileAt,
  matrix: readonly number[],
  litColor: number,
): void {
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
}

/** The player's side notes, and the one a hint places ringed. */
function drawSideNotes(
  { dr, notes, ts, lt, tx, ty, cx, cy }: TileAt,
  ringThickness: number,
): void {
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
}

/** Just inside the tile, the first that applies: a band round a lock the
 * answer contradicts, a ring round the tile a hint turns and locks, or a
 * band round one the hint reasons from. */
function drawTileMark(
  { dr, notes, ts, lt, tx, ty }: TileAt,
  ringThickness: number,
): void {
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
}

/** Walls along grid edges: one flat fill, wider than the line between tiles
 * by `wallOutline` on each side, and a join at each corner a wall ends at. */
function drawWalls({
  dr,
  tile,
  ts,
  tx,
  ty,
  borderBr,
  borderTl,
  wallOutline,
}: TileAt): void {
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
}
