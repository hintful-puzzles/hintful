/**
 * An answer on the edges (`answer.value.sort: edge`): each edge's value is
 * drawn by its edge painter (`pieces/edge-value.ts`), each of the edge's two
 * squares its half in its own clip, red where a rule breaks at the edge or
 * Check & Save found it wrong; the rim as a wall where a value is painted
 * one; in the hint's outline color where a step reasons from the edge; and
 * the half-grid cursor where it rests on an edge or a corner.
 */

import {
  COL_BACKGROUND,
  COL_CURSOR,
  COL_ERROR,
  COL_HINT_OUTLINE,
} from "../../../color/roles.ts";
import { need } from "../../../contract/need.ts";
import type { GridCursor } from "../../../input/pointer.ts";
import { drawRectCorners } from "../../../render/draw.ts";
import { drawPathStart, pathStrokeThickness } from "../../../render/path-arrow.ts";
import {
  discRadius,
  type EdgeValuePainter,
  runsOut,
} from "../../../render/pieces/edge-value.ts";
import { type WinTone, winSlot } from "../../../render/win-wave.ts";
import type { FillMistake } from "../../answer.ts";
import { type FillBoard, spaceOf } from "../../board.ts";
import { exitsOn } from "../../exits.ts";
import { type FillPlay, isLineValue } from "../../play.ts";
import type { FillPalette } from "../palette.ts";
import { COL_CELL, COL_GRID } from "../palette.ts";
import type { FillSetup } from "../setup.ts";
import {
  CORNER_CURSOR_SHIFT,
  DIRS,
  dirTo,
  EDGE_ADDED_SHIFT,
  EDGE_CURSOR_SHIFT,
  EDGE_DROPPED_SHIFT,
  EDGE_ERR_SHIFT,
  EDGE_MISTAKE_SHIFT,
  EDGE_VALUE_BITS,
  HINT_SIDE_SHIFT,
  TINT_FILL,
  TINT_INSIDE_SHIFT,
  TINT_SIDE_BITS,
  TINT_SIDE_SHIFT,
  TONE_SHIFT,
} from "../tile-word.ts";
import {
  ARRIVES_COLOR_SHIFT,
  ARRIVES_SHIFT,
  CHAIN_FIELD,
  PIECE_SHIFT,
} from "./chains.ts";
import type { TileFrame } from "./layer.ts";

const VALUE_MASK = (1 << EDGE_VALUE_BITS) - 1;

/** Each cell's edge word on `shown`, with `errors` the edges a rule breaks
 * at and `mistakes` those Check & Save found wrong; all 0 on an answer on
 * the cells. An edge the board fixes at its blank value is drawn as none:
 * the clue that fixes it (Galaxies' dot) says it. Where `drawn` is the board
 * under a line being drawn, `shown` being what releasing it would make, the
 * lines it would add are marked, and those it would take up stay, marked. */
export function edgeWordsOf(
  cx: FillSetup,
  shown: FillBoard,
  errors: Uint8Array,
  mistakes: readonly FillMistake[],
  drawn: FillBoard | null,
): Int32Array {
  const { w, h } = shown;
  const out = new Int32Array(w * h);
  if (!cx.onEdges) return out;
  const sp = spaceOf(cx.module, shown);
  const wrong = new Set<number>();
  for (const m of mistakes) if (m.kind === "value") wrong.add(m.cell);
  const blank = cx.module.play?.blank;
  const lined = (v: number) => isLineValue(cx.play, v);
  for (const e of sp.edges) {
    // A line turned round is one the drag adds.
    const added =
      drawn !== null && lined(shown.values[e]) && drawn.values[e] !== shown.values[e];
    const dropped = drawn !== null && !lined(shown.values[e]) && lined(drawn.values[e]);
    const held = dropped ? drawn.values[e] : shown.values[e];
    const barred = shown.fixed[e] !== 0 && held === blank;
    const v = barred ? 0 : held;
    if (v > VALUE_MASK) throw new Error(`edge ${e}: value ${v} has no room in a side`);
    const ends = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]] as const;
    const flags =
      // An edge drawn as none breaks no rule: its error bit says the board
      // fixes it at no line, which a step citing it draws as a bar.
      ((errors[e] === 1 && v !== 0) || barred ? 1 << EDGE_ERR_SHIFT : 0) |
      (wrong.has(e) ? 1 << EDGE_MISTAKE_SHIFT : 0) |
      (added ? 1 << EDGE_ADDED_SHIFT : 0) |
      (dropped ? 1 << EDGE_DROPPED_SHIFT : 0);
    for (const [a, b] of [ends, [ends[1], ends[0]] as const]) {
      const d = dirTo(w, a, b);
      if (d < 0) throw new Error(`edge ${e}: cells ${a} and ${b} are not side by side`);
      out[a] |= (v << (EDGE_VALUE_BITS * d)) | (flags << d);
    }
  }
  outerSides(cx, shown, sp.cells, out);
  return out;
}

/** Add to `out` the values on the sides no edge is on: the rim's wall, and
 * the lines that leave the board. */
function outerSides(
  cx: FillSetup,
  shown: FillBoard,
  cells: Iterable<number>,
  out: Int32Array,
): void {
  const { w, h } = shown;
  // The rim is a wall's on every side no edge is on.
  if (cx.rimWall !== 0)
    for (const c of cells)
      for (const [d, [dx, dy]] of DIRS.entries()) {
        const x = (c % w) + dx;
        const y = Math.floor(c / w) + dy;
        if (x < 0 || y < 0 || x >= w || y >= h)
          out[c] |= cx.rimWall << (EDGE_VALUE_BITS * d);
      }
  // A line that leaves the board does so by a side no edge is on.
  if (cx.ends !== null)
    for (const { cell, side } of exitsOn(cx.ends, shown))
      out[cell] |= need(cx.play.primary, "play primary") << (EDGE_VALUE_BITS * side);
}

/** The ground round the board, where a square is off it, and the grid line of
 * each square on it above and to the left, which this tile owns: past a square
 * on the board the outline is drawn as past the grid's own rim. */
export function paintOff({ dr, tile, at, lay }: TileFrame, off: Uint8Array): void {
  const [x, y] = at;
  const c = y * lay.f.boardW + x;
  dr.drawRect(tile, COL_BACKGROUND);
  const above = y > 0 && off[c - lay.f.boardW] !== 1;
  const before = x > 0 && off[c - 1] !== 1;
  const corner = x > 0 && y > 0 && off[c - lay.f.boardW - 1] !== 1;
  if (above) dr.drawRect({ ...tile, h: 1 }, COL_GRID);
  if (before) dr.drawRect({ ...tile, w: 1 }, COL_GRID);
  if (corner && !above && !before) dr.drawRect({ ...tile, w: 1, h: 1 }, COL_GRID);
}

/** The bits of square `(x, y)`'s edge word for the half-grid `cursor`: the
 * side or the corner of the square it rests on. Its middle is the tile
 * word's `CURSOR`. */
export function edgeCursorBits(cursor: GridCursor, x: number, y: number): number {
  const u = cursor.x - 2 * x;
  const v = cursor.y - 2 * y;
  if (!cursor.visible || u < 0 || u > 2 || v < 0 || v > 2 || (u === 1 && v === 1))
    return 0;
  if (u % 2 !== v % 2) {
    const d = v === 0 ? 0 : u === 2 ? 1 : v === 2 ? 2 : 3;
    return 1 << (EDGE_CURSOR_SHIFT + d);
  }
  const k = v === 0 ? u / 2 : 3 - u / 2;
  return 1 << (CORNER_CURSOR_SHIFT + k);
}

/** The tile's part of the cursor on one of its sides or corners: corner
 * brackets round the point, as a square's cursor is drawn, each tile the
 * point touches drawing what lies in its clip. */
export function paintEdgeCursor(f: TileFrame): void {
  const { tile, ts, edgeWord } = f;
  const thick = Math.max(2, ts >> 4);
  for (let d = 0; d < 4; d++)
    if (edgeWord & (1 << (EDGE_CURSOR_SHIFT + d))) {
      const [dx, dy] = DIRS[d];
      const half = Math.floor(ts / 2);
      const x = tile.x + half + dx * half;
      const y = tile.y + half + dy * half;
      drawRectCorners(f.dr, x, y, Math.floor(ts / 4), COL_CURSOR, thick);
    }
  for (let k = 0; k < 4; k++)
    if (edgeWord & (1 << (CORNER_CURSOR_SHIFT + k))) {
      const x = tile.x + (k === 1 || k === 2 ? ts : 0);
      const y = tile.y + (k >= 2 ? ts : 0);
      drawRectCorners(f.dr, x, y, Math.floor(ts / 6), COL_CURSOR, thick);
    }
}

/** Whether a value drawn dark covers the square from one of its sides, so
 * what is drawn over it takes the light ink. */
export function darkEdge(pal: FillPalette, edgeWord: number): boolean {
  for (let d = 0; d < 4; d++) {
    const v = (edgeWord >> (EDGE_VALUE_BITS * d)) & VALUE_MASK;
    if (pal.edgeByValue.get(v)?.painter.dark === true) return true;
  }
  return false;
}

/** The side of a square a mark covering both its squares lies on (a
 * domino), -1 where none does. */
export function coveredSide(pal: FillPalette, edgeWord: number): number {
  for (let d = 0; d < 4; d++) {
    const v = (edgeWord >> (EDGE_VALUE_BITS * d)) & VALUE_MASK;
    if (pal.edgeByValue.get(v)?.painter.covers === true) return d;
  }
  return -1;
}

/** The tile's half of the value on each of its sides: none inside a claim,
 * whose fill says it, and a wall round a claim not yet settled in its
 * clue's line color (`layers/tints.ts`). On a board of lines through
 * numbers a line takes its piece's color (`layers/chains.ts`), with an edge
 * under it, every edge before any color so that one side's edge never cuts
 * across another at a turn. */
export function paintEdgeValues(pal: FillPalette, f: TileFrame, play: FillPlay): void {
  const marks: {
    placed: { painter: EdgeValuePainter; slot: readonly number[] };
    d: number;
    color: number;
    beside: number;
    value: number;
  }[] = [];
  const edged: { painter: EdgeValuePainter; d: number }[] = [];
  // The sides of the square holding value `v`.
  const beside = (v: number): number =>
    [0, 1, 2, 3].reduce(
      (s, d) =>
        ((f.edgeWord >> (EDGE_VALUE_BITS * d)) & VALUE_MASK) === v ? s | (1 << d) : s,
      0,
    );
  // A side a step reasons from that holds nothing: a line it tries, where
  // the answer has a line to try.
  const tried = [...pal.edgeByValue.values()].find((p) => p.painter.thin);
  for (let d = 0; d < 4; d++) {
    const v = (f.edgeWord >> (EDGE_VALUE_BITS * d)) & VALUE_MASK;
    const placed = v === 0 ? undefined : pal.edgeByValue.get(v);
    if (v === 0 && f.hintWord & (1 << (HINT_SIDE_SHIFT + d))) {
      if (f.edgeWord & (1 << (EDGE_ERR_SHIFT + d))) paintBar(f, d);
      else tried?.painter.thin?.(f.dr, f.tile, d, COL_HINT_OUTLINE);
    }
    if (placed === undefined || f.tint & (1 << (TINT_INSIDE_SHIFT + d))) continue;
    const { color, edge } = sideInk(pal, f, play, { d, v, placed });
    marks.push({ placed, d, color, beside: beside(v), value: v });
    if (edge) edged.push({ painter: placed.painter, d });
  }
  for (const { painter, d } of edged)
    painter.under?.(f.dr, f.tile, d, pal.COL_CHAIN_EDGE);
  for (const { placed, d, beside } of marks)
    placed.painter.bed?.(f.dr, f.tile, d, beside, placed.slot);
  // Under the arrow out of it, which a tile cannot tell leaves a ring: the
  // arrow joins the letter's disc and runs out over the ring.
  paintRunStart(f, play, marks);
  for (const { placed, d, color, beside } of marks)
    placed.painter.paint(f.dr, f.tile, d, color, beside, placed.slot);
}

/** One more than the line color an extra tints the wall on side `d`
 * (`ExtraColors.tintLines`), 0 where it tints none. */
const tintLine = (pal: FillPalette, tint: number, d: number): number =>
  pal.extras.tintLines === undefined
    ? 0
    : (tint >> (TINT_SIDE_SHIFT + TINT_SIDE_BITS * d)) & TINT_FILL;

/** The ink of value `v` on side `d` of the tile, drawn by `placed`, and
 * whether it is edged as a colored line is. */
function sideInk(
  pal: FillPalette,
  f: TileFrame,
  play: FillPlay,
  side: {
    d: number;
    v: number;
    placed: { slot: readonly number[]; painter: EdgeValuePainter };
  },
): { color: number; edge: boolean } {
  const { d, v, placed } = side;
  const piece = (f.chain >> PIECE_SHIFT) & CHAIN_FIELD;
  const arrives = (f.chain >> ARRIVES_SHIFT) & CHAIN_FIELD;
  const bad =
    f.edgeWord & ((1 << (EDGE_ERR_SHIFT + d)) | (1 << (EDGE_MISTAKE_SHIFT + d)));
  const line = tintLine(pal, f.tint, d);
  const reasoned = (f.hintWord & (1 << (HINT_SIDE_SHIFT + d))) !== 0;
  // The win flash lights a mark covering its squares, and the lines it
  // runs along.
  const tone =
    placed.painter.covers || (f.litLines && isLineValue(play, v))
      ? (((f.word >> TONE_SHIFT) & 3) as WinTone)
      : 0;
  const added = (f.edgeWord & (1 << (EDGE_ADDED_SHIFT + d))) !== 0;
  const dropped = (f.edgeWord & (1 << (EDGE_DROPPED_SHIFT + d))) !== 0;
  // The number whose color the side takes: the line arriving from the
  // number before is still that stretch's.
  const chain =
    !isLineValue(play, v) || piece === 0
      ? 0
      : d + 1 === arrives
        ? (f.chain >> ARRIVES_COLOR_SHIFT) & CHAIN_FIELD
        : piece;
  const color =
    added || dropped
      ? pal.COL_STROKE + (dropped ? 1 : 0)
      : tone
        ? winSlot(tone)
        : bad !== 0
          ? COL_ERROR
          : reasoned
            ? COL_HINT_OUTLINE
            : chain > 0
              ? pal.COL_CHAIN + chain - 1
              : line > 0
                ? pal.COL_TINT_LINE + line - 1
                : placed.slot[0];
  // A lit line is edged as a colored one is, so the flash's pale lead
  // reads on the square.
  return { color, edge: chain > 0 && !added && !dropped && bad === 0 && !reasoned };
}

/** The ring round the first square of a run of lines that run one way: a
 * line out of it and none in, in that line's color. */
function paintRunStart(
  f: TileFrame,
  play: FillPlay,
  marks: readonly { d: number; color: number; value: number }[],
): void {
  if (play.trace?.back === undefined) return;
  let out: number | null = null;
  for (const { d, color, value } of marks) {
    if (!isLineValue(play, value)) continue;
    if (!runsOut(value === play.primary, d)) return;
    out = color;
  }
  if (out === null) return;
  const { dr, ts, tile } = f;
  const half = Math.floor(ts / 2);
  // Clear of a letter's disc in its box's color by a stroke's width, so the
  // ring does not merge into it.
  const boxed =
    play.boxes !== undefined && ((f.chain >> PIECE_SHIFT) & CHAIN_FIELD) !== 0;
  drawPathStart(
    dr,
    ts,
    { x: tile.x + half, y: tile.y + half },
    discRadius(ts) + (boxed ? pathStrokeThickness(ts) : 0),
    out,
    COL_CELL,
  );
}

/** A short bar along side `d`, for a side a step reasons from that the board
 * holds no line across: nothing else is drawn there to take the outline's
 * color. */
function paintBar({ dr, tile, ts }: TileFrame, d: number): void {
  const half = Math.max(2, Math.floor(ts / 5));
  const thick = Math.max(2, Math.floor(ts / 10));
  const mid = Math.floor(ts / 2);
  const far = ts - thick;
  dr.drawRect(
    [
      { x: tile.x + mid - half, y: tile.y, w: 2 * half, h: thick },
      { x: tile.x + far, y: tile.y + mid - half, w: thick, h: 2 * half },
      { x: tile.x + mid - half, y: tile.y + far, w: 2 * half, h: thick },
      { x: tile.x, y: tile.y + mid - half, w: thick, h: 2 * half },
    ][d],
    COL_HINT_OUTLINE,
  );
}
