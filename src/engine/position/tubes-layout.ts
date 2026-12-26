/**
 * Where the tubes of a board of tubes stand: a grid of `w` tubes by `h`
 * slots, row 0 each tube's mouth, reflowed into as many rows of tubes as keep
 * the board no wider than tall. The draw (`tubes-draw.ts`), the input that
 * reads a press (`carry-input.ts`) and the hint's drag all read this one
 * geometry (`docs/mechanics.md`).
 *
 * A tube that hangs is a string: row 0 is where it is tied, its end is free,
 * and what it holds fills it from the top. One tied to a color goes with the
 * last bead of it, and the rest keep their places.
 */

import type { Point, Rect, Size } from "../contract/types.ts";

/** A board's sides, in tubes and slots. */
export interface TubeBoard {
  readonly w: number;
  readonly h: number;
  /** Whether the tubes are strings, held at the top. */
  readonly hangs?: boolean;
}

/** `board` as `draw` stands its tubes. */
export const tubeBoard = (
  { tubes }: { readonly tubes: { readonly hangs?: string } },
  { w, h }: Size,
): TubeBoard => ({ w, h, hangs: tubes.hangs !== undefined });

/** A tile's size, in pixels, where the board is first laid out. */
export const PREFERRED_TUBES_TILE = 36;

const tubesBorder = (ts: number): number => Math.floor(ts / 2);
/** From one tube's left edge to the next's. */
const pitch = (ts: number): number => Math.floor((ts * 3) / 2);
/** Room above a tube's mouth for the run picked up out of it, or for what a
 * string is tied to. */
const headroom = (ts: number): number => ts;
/** A row of tubes: the headroom, the slots, and a gap below, into which a run
 * picked up off a string drops. */
const rowHeight = (b: TubeBoard, ts: number): number =>
  headroom(ts) + b.h * ts + Math.floor(ts / 2);

/** How many rows the tubes stand in: the fewest that keep the board no wider
 * than tall. */
function rowsFor(b: TubeBoard): number {
  for (let rows = 1; ; rows++) {
    const across = Math.ceil(b.w / rows) * 3;
    if (across <= rows * (2 * b.h + 3)) return rows;
  }
}

/** How many tubes stand in a full row. */
export const perRowOf = (b: TubeBoard): number => Math.ceil(b.w / rowsFor(b));

export function tubesSize(b: TubeBoard, ts: number): Size {
  const rows = rowsFor(b);
  const inset = tubesBorder(ts);
  return {
    w: 2 * inset + perRowOf(b) * pitch(ts),
    h: 2 * inset + rows * rowHeight(b, ts),
  };
}

/** Where tube `t` stands: its column and row, and its region, the box from
 * the top of its headroom to the gap below it, a pitch wide. */
export function tubeAt(
  b: TubeBoard,
  ts: number,
  t: number,
): { col: number; row: number; region: Rect; inside: Rect } {
  const rows = rowsFor(b);
  const perRow = perRowOf(b);
  const row = Math.floor(t / perRow);
  const col = t % perRow;
  const inRow = row < rows - 1 ? perRow : b.w - perRow * (rows - 1);
  const inset = tubesBorder(ts);
  const x = inset + Math.floor(((perRow - inRow) * pitch(ts)) / 2) + col * pitch(ts);
  const y = inset + row * rowHeight(b, ts);
  const region = { x, y, w: pitch(ts), h: rowHeight(b, ts) };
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

/** How far down its string a run picked up hangs: less than the gap below it. */
export const stringDrop = (ts: number): number => Math.floor(ts * 0.45);

/** How many beads string `t` of `values` holds. */
export function beadsOn(values: ArrayLike<number>, b: TubeBoard, t: number): number {
  let n = 0;
  while (n < b.h && values[n * b.w + t] !== 0) n++;
  return n;
}

/** Whether each string is gone, by the color each is tied to (`own`, 0 for none)
 * and the colors there still are, 0 or not. */
export const goneStrings = (
  own: readonly number[],
  colors: ArrayLike<number>,
): boolean[] => {
  const left = new Set(Array.from(colors));
  return own.map((v) => v !== 0 && !left.has(v));
};

/** The slot of string `t` that means row `y` of it: a bead's, where it holds
 * any, or its first. */
export const beadNear = (
  values: ArrayLike<number>,
  b: TubeBoard,
  t: number,
  y: number,
): number => Math.max(0, Math.min(Math.floor(y), beadsOn(values, b, t) - 1)) * b.w + t;

/** Where the keyboard's cursor is on a board of strings: the bead it would
 * pick up, or, with a run picked up from the slot `lifted`, where that would
 * land on the cursor's string. */
export function stringCursor(
  values: ArrayLike<number>,
  b: TubeBoard,
  cursor: Point,
  lifted: number | null,
): number {
  if (lifted === null) return beadNear(values, b, cursor.x, cursor.y);
  if (lifted % b.w === cursor.x) return lifted;
  return Math.min(beadsOn(values, b, cursor.x), b.h - 1) * b.w + cursor.x;
}

/** The middle of slot `i`. */
export function slotMiddle(b: TubeBoard, ts: number, i: number): Point {
  const { x, y, w, h } = slotRect(b, ts, i);
  return { x: x + Math.floor(w / 2), y: y + Math.floor(h / 2) };
}
