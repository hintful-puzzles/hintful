/**
 * Where the tubes of a board of tubes stand: a grid of `w` tubes by `h`
 * slots, row 0 each tube's mouth, reflowed into as many rows of tubes as keep
 * the board no wider than tall. The draw (`tubes-draw.ts`), the input that
 * reads a press (`carry-input.ts`) and the hint's drag all read this one
 * geometry (`docs/mechanics.md`).
 */

import type { Point, Rect, Size } from "../contract/types.ts";

/** A board's sides, in tubes and slots. */
export interface TubeBoard {
  readonly w: number;
  readonly h: number;
}

/** A tile's size, in pixels, where the board is first laid out. */
export const PREFERRED_TUBES_TILE = 36;

const tubesBorder = (ts: number): number => Math.floor(ts / 2);
/** From one tube's left edge to the next's. */
const pitch = (ts: number): number => Math.floor((ts * 3) / 2);
/** Room above a tube's mouth for the run picked up out of it. */
const headroom = (ts: number): number => ts;
/** A row of tubes: the headroom, the slots, and a gap below. */
const rowHeight = (h: number, ts: number): number =>
  headroom(ts) + h * ts + Math.floor(ts / 2);

/** How many rows `w` tubes of `h` stand in: the fewest that keep the board
 * no wider than tall. */
function rowsFor(w: number, h: number): number {
  for (let rows = 1; ; rows++) {
    const across = Math.ceil(w / rows) * 3;
    if (across <= rows * (2 * h + 3)) return rows;
  }
}

/** How many tubes stand in a full row. */
export const perRowOf = (b: TubeBoard): number => Math.ceil(b.w / rowsFor(b.w, b.h));

export function tubesSize(b: TubeBoard, ts: number): Size {
  const rows = rowsFor(b.w, b.h);
  const inset = tubesBorder(ts);
  return {
    w: 2 * inset + perRowOf(b) * pitch(ts),
    h: 2 * inset + rows * rowHeight(b.h, ts),
  };
}

/** Where tube `t` stands: its column and row, and its region, the box from
 * the top of its headroom to the gap below it, a pitch wide. */
export function tubeAt(
  b: TubeBoard,
  ts: number,
  t: number,
): { col: number; row: number; region: Rect; inside: Rect } {
  const rows = rowsFor(b.w, b.h);
  const perRow = perRowOf(b);
  const row = Math.floor(t / perRow);
  const col = t % perRow;
  const inRow = row < rows - 1 ? perRow : b.w - perRow * (rows - 1);
  const inset = tubesBorder(ts);
  const x = inset + Math.floor(((perRow - inRow) * pitch(ts)) / 2) + col * pitch(ts);
  const y = inset + row * rowHeight(b.h, ts);
  const region = { x, y, w: pitch(ts), h: rowHeight(b.h, ts) };
  const inside = {
    x: x + Math.floor((pitch(ts) - ts) / 2),
    y: y + headroom(ts),
    w: ts,
    h: b.h * ts,
  };
  return { col, row, region, inside };
}

/** The tube under pixel `p`, by the column and row it falls in, or null. */
export function tubeUnder(b: TubeBoard, ts: number, p: Point): number | null {
  for (let t = 0; t < b.w; t++) {
    const { region } = tubeAt(b, ts, t);
    if (
      p.x >= region.x &&
      p.x < region.x + region.w &&
      p.y >= region.y &&
      p.y < region.y + region.h
    )
      return t;
  }
  return null;
}

/** The middle of tube `t`'s slots: where a tap on it is aimed. */
export function tubeCenter(b: TubeBoard, ts: number, t: number): Point {
  const { inside } = tubeAt(b, ts, t);
  return {
    x: inside.x + Math.floor(inside.w / 2),
    y: inside.y + Math.floor(inside.h / 2),
  };
}

/** The middle of tube `t`'s foot, which the cursor's bar lies under. */
export function tubeFoot(b: TubeBoard, ts: number, t: number): Point {
  const { inside } = tubeAt(b, ts, t);
  return { x: inside.x + Math.floor(inside.w / 2), y: inside.y + inside.h };
}

/** The box of grid slot `i` (row 0 the mouth). */
export function slotRect(b: TubeBoard, ts: number, i: number): Rect {
  const { inside } = tubeAt(b, ts, i % b.w);
  return { x: inside.x, y: inside.y + Math.floor(i / b.w) * ts, w: ts, h: ts };
}
