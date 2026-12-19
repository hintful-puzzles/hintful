/**
 * How a board of turned pieces (`play.turns`) is drawn (upstream net.c's
 * `game_redraw`): each square its wires as one
 * polygon, lit where they are joined to the source and red where they break a
 * rule, a box on a dead end and on the source, the surface of a given under a
 * locked square, the player's side notes and the walls. A turn spins its
 * square, and the win flash spreads from the source along the wires.
 *
 * The squares are drawn over a `(w+2)×(h+2)` grid, one ring wider than the
 * board, so a wall on the outer edge has somewhere to draw its outline. A
 * wrapping board is drawn scrolled by the view's origin.
 */

import {
  anticlockwise,
  clockwise,
  DIRECTIONS,
  dirX,
  dirY,
  opposite,
} from "../../board/square-edges.ts";
import { TWO } from "../../color/colors.ts";
import {
  cellSurface,
  GRID_DARK,
  givenSurface,
  INK,
  PENCIL_BODY,
  pencilColor,
  surfaceGrid,
} from "../../color/palette.ts";
import { COL_BACKGROUND, rolePalette } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import { SQUARE, stepMarks } from "../../contract/hint-words.ts";
import type { Color, Size } from "../../contract/types.ts";
import { computeActive, wireDistance } from "../../mechanics/wires.ts";
import { liveErrors } from "../../render/live-errors.ts";
import {
  type PencilIndicatorStyle,
  pencilIndicatorBox,
  pencilIndicatorCanvas,
  repaintPencilIndicator,
} from "../../render/pencil-indicator.ts";
import { TileCache } from "../../render/tile-cache.ts";
import { WIN_LEAD } from "../../render/win-wave.ts";
import { rulesOf } from "../answer.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { ASKED_WIRE, WIRE_SIDE } from "../marks.ts";
import { bareDrawState, NO_MARGINS } from "../render/bare.ts";
import type { FillDrawState, FillFrame, FillRender } from "../render.ts";
import {
  boardMargin,
  COL_BORDER,
  COL_CELL,
  COL_ENDPOINT,
  COL_LOCKED,
  COL_PENCIL,
  COL_PENCIL_BODY,
  COL_POWERED,
  COL_WALL,
  COL_WIRE,
  drawTile,
  HINT_OUTLINE_SIDE_SHIFT,
  HINT_OUTLINE_TILE,
  HINT_RING_SIDE_SHIFT,
  HINT_RING_TILE,
  HINT_STRIPES,
  lineThick,
  MISTAKE_SIDE_SHIFT,
  MISTAKE_TILE,
  NOTE_BITS,
  NOTE_PIN,
  TILE_CORNER_SHIFT,
  TILE_CURSOR,
  TILE_END_SHIFT,
  TILE_FLASH,
  TILE_FLASH_LEAD,
  TILE_LOCKED,
  TILE_ONTO_SHIFT,
  TILE_TURNING,
  TILE_WALL_SHIFT,
  TILE_WIRE_SHIFT,
  type TurnedDrawState,
} from "./tile.ts";
import {
  geometryOfBoard,
  LOCKED,
  NO_WIRE,
  type TurnedGeometry,
  turnedOf,
  turnedValues,
  WIRE,
  wallsOf,
} from "./turning.ts";
import { turnedView } from "./ui.ts";

const PREFERRED_TILE_SIZE = 32;
export const TURN_TIME = 0.13;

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

/** The board and its closing grid line, inside {@link boardMargin}. */
function computeSize(p: { readonly w: number; readonly h: number }, ts: number): Size {
  const lt = lineThick(ts);
  return pencilIndicatorCanvas({ w: ts * p.w + lt, h: ts * p.h + lt }, ts);
}

/** How long a move animates: a turn of one square spins it, and undone spins
 * it back; anything else is instant. */
export function turnAnimLength(a: FillBoard, b: FillBoard, dir = 1): number {
  return turnedOf(dir === -1 ? a : b).spun === null ? 0 : TURN_TIME;
}

/** The sides breaking `rule` as the squares are turned, none where the board
 * names no such rule. */
function turnedBreaks(module: FillModule, b: FillBoard, rule?: string) {
  if (rule === undefined) return [];
  const read = liveErrors(rulesOf(module), b, turnedValues(module, b));
  return read.byRule.get(rule) ?? [];
}

/**
 * Each square's wires that show as breaking a rule: the sides a broken rule
 * or clue is at, every side of a square whose own piece is broken, and, with
 * `loops`, the sides of the description's loop rule read on the squares as
 * turned rather than as recorded.
 */
function wiresInError(module: FillModule, b: FillBoard, loops: boolean): Uint8Array {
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
    for (const at of turnedBreaks(module, b, turns.loops?.rule))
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

/** The wall on side `d` of view cell `(dx, dy)`: on the cells either side of
 * it, and a corner join on the four cells that touch its ends. */
function packWall(
  td: Int32Array,
  cell: (x: number, y: number) => number,
  dx: number,
  dy: number,
  d: number,
): void {
  const cw = clockwise(d);
  const acw = anticlockwise(d);
  td[cell(dx, dy)] |= d << TILE_WALL_SHIFT;
  td[cell(dx + dirX(d), dy + dirY(d))] |= opposite(d) << TILE_WALL_SHIFT;
  td[cell(dx + dirX(acw), dy + dirY(acw))] |= cw << TILE_CORNER_SHIFT;
  td[cell(dx + dirX(acw) + dirX(d), dy + dirY(acw) + dirY(d))] |=
    opposite(d) << TILE_CORNER_SHIFT;
  td[cell(dx + dirX(cw), dy + dirY(cw))] |= d << TILE_CORNER_SHIFT;
  td[cell(dx + dirX(cw) + dirX(d), dy + dirY(cw) + dirY(d))] |=
    acw << TILE_CORNER_SHIFT;
}

/** The index of view cell `(x, y)` in the caches, on a board `w` wide. */
const viewCell = (w: number, x: number, y: number): number =>
  (y + 1) * (w + 2) + (x + 1);

/** What a frame of a board of turned pieces packs its tiles from: the board
 * drawn (the one before a turn while it spins), the square turning and its
 * angle, the wires and what they reach, and the step's and the mistakes'
 * marks. */
function turnFrameOf(module: FillModule, frame: FillFrame) {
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
  const at = { x: source % w, y: Math.floor(source / w) };
  const active = computeActive({ w, h, tiles: wires, barriers: walls }, at, 1);
  const errors = wiresInError(module, board, view.loops);
  // The win flash spreads from the source: a tile's position is its
  // distance along the wires, and a tile they do not reach is never asked.
  const reach = flash.winning
    ? wireDistance(w, h, wires, walls, source % w, Math.floor(source / w))
    : null;
  const marks = stepMarks(hint);
  // Check & Save: a locked tile, and each tile's side of a wrong note.
  const wrongTiles = new Set<number>();
  const wrongSides = new Set<number>();
  for (const m of mistakes ?? [])
    if (m.kind === "lock") wrongTiles.add(m.cell);
    else wrongSides.add(m.cell);
  return {
    board,
    g,
    w,
    h,
    ui,
    flash,
    turning,
    angle,
    tiles,
    view,
    walls,
    wires,
    source,
    active,
    errors,
    reach,
    ringTiles: new Set(marks.of("ring", SQUARE)),
    outlineTiles: new Set(marks.of("outline", SQUARE)),
    stripedTiles: new Set(marks.of("stripes", SQUARE)),
    ringSides: new Map(marks.of("ring", ASKED_WIRE).map((s) => [s.edge, s.value])),
    outlineSides: new Set(marks.of("outline", WIRE_SIDE)),
    wrongTiles,
    wrongSides,
  };
}

type TurnFrame = ReturnType<typeof turnFrameOf>;

/** Tile `i`'s notes word: each side's note, mistake and hint marks, and the
 * tile's own. */
function tileNotes(tf: TurnFrame, i: number): number {
  const { g, walls, board, ui } = tf;
  let notes = 0;
  for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
    const e = g.sideEdge[i * 16 + d];
    if (e < 0) continue;
    if (!(walls[i] & d)) notes |= noteOn(board.values, g, i, d) << (dsh * NOTE_BITS);
    if (tf.wrongSides.has(e)) notes |= 1 << (MISTAKE_SIDE_SHIFT + dsh);
    notes |= (tf.ringSides.get(e) ?? 0) << (HINT_RING_SIDE_SHIFT + 2 * dsh);
    if (tf.outlineSides.has(e)) notes |= 1 << (HINT_OUTLINE_SIDE_SHIFT + dsh);
  }
  if (tf.wrongTiles.has(i)) notes |= MISTAKE_TILE;
  if (tf.ringTiles.has(i)) notes |= HINT_RING_TILE;
  if (tf.outlineTiles.has(i)) notes |= HINT_OUTLINE_TILE;
  if (tf.stripedTiles.has(i)) notes |= HINT_STRIPES;
  if (ui.pencilMode && ui.pin === i) notes |= NOTE_PIN;
  return notes;
}

/** Tile `i`'s own state: turning, an end, locked, and its win flash. */
function tileState(tf: TurnFrame, i: number): number {
  const { reach, flash } = tf;
  let word = 0;
  if (i === tf.turning) word |= TILE_TURNING;
  if (i === tf.source) word |= 3 << TILE_END_SHIFT;
  else if (DIRECTIONS.includes(tf.wires[i]))
    // A tile with a single wire is a dead end.
    word |= (tf.active[i] ? 2 : 1) << TILE_END_SHIFT;
  if (tf.tiles[i] & LOCKED) word |= TILE_LOCKED;
  if (reach !== null && reach[i] >= 0) {
    const tone = flash.win(reach[i]);
    if (tone) word |= tone === WIN_LEAD ? TILE_FLASH | TILE_FLASH_LEAD : TILE_FLASH;
  }
  return word;
}

/** Tile `(gx, gy)` at view cell `(dx, dy)`: its walls and wires, on it and
 * the cells they reach onto, its notes and its state. */
function packTile(
  tf: TurnFrame,
  ds: TurnedDrawState,
  [dx, dy]: readonly [number, number],
  gx: number,
  gy: number,
): void {
  const { w, wires, walls, ui } = tf;
  const td = ds.toDraw;
  const cell = (x: number, y: number): number => viewCell(w, x, y);
  const i = gy * w + gx;
  const here = cell(dx, dy);
  const t = wires[i];
  for (let d = 1, dsh = 0; d < 16; d *= 2, dsh++) {
    if (walls[i] & d) packWall(td, cell, dx, dy, d);
    if (t & d) {
      const code = tf.errors[i] & d ? 3 : tf.active[i] ? 2 : 1;
      td[here] |= code << (TILE_WIRE_SHIFT + dsh * 2);
      if (i !== tf.turning)
        td[cell(dx + dirX(d), dy + dirY(d))] |=
          code << (TILE_ONTO_SHIFT + (dsh ^ 2) * 2);
    }
  }
  if (ui.cursor.visible && gx === ui.cursor.x && gy === ui.cursor.y)
    td[here] |= TILE_CURSOR;
  ds.notesToDraw[here] = tileNotes(tf, i);
  td[here] |= tileState(tf, i);
}

/** A board of turned pieces drawn: the tiles and the notes-mode pencil. */
export function turningRender(module: FillModule): FillRender {
  const redraw = (dr: GameDrawing, base: FillDrawState, frame: FillFrame): void => {
    const ds = base as TurnedDrawState;
    const tf = turnFrameOf(module, frame);
    const { board, w, h, view, angle, ui } = tf;
    ds.toDraw.fill(0);
    ds.notesToDraw.fill(0);
    const canvas = computeSize(board, ds.tileSize);
    if (ds.tiles.firstFrame()) {
      dr.drawRect({ x: 0, y: 0, w: canvas.w, h: canvas.h }, COL_BACKGROUND);
      dr.drawUpdate({ x: 0, y: 0, w: canvas.w, h: canvas.h });
    }
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++)
        packTile(tf, ds, [dx, dy], (dx + view.origin.x) % w, (dy + view.origin.y) % h);

    // Every tile that differs from last time, and any turning or just turned,
    // since its angle changes every frame.
    const { toDraw: td, notesToDraw: nd } = ds;
    for (let dy = -1; dy < h + 1; dy++) {
      for (let dx = -1; dx < w + 1; dx++) {
        const i = viewCell(w, dx, dy);
        const word = td[i];
        const wasTurning = ds.tiles.shown(i) & TILE_TURNING;
        if (ds.tiles.changed(i, word, nd[i]) || (wasTurning | word) & TILE_TURNING)
          drawTile(dr, ds, { x: dx, y: dy }, word, nd[i], angle);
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
