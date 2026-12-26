/**
 * A division into pieces with every second piece of a shape taken off, so that
 * what is left is a board of a jagged outline on which each shape is once.
 *
 * Pieces come off one at a time in a random order, a piece only where the rest
 * stays joined and no square off the board is closed in by it: the outline is
 * one line, which a player reads round. A board that reaches fewer than the
 * grid's four sides is refused, so that a board is the size it is asked for as,
 * and so is a division with no piece to take off.
 * Measured on 200 divisions a size (2026-12-26), 141 are kept at 6x10, 104 at
 * 8x10 and 71 at 10x10. Choosing the piece that shortens the outline most, or
 * least, keeps fewer at the larger sizes, by not reaching the sides or by
 * leaving a second piece that holds the board together.
 */

import { shuffle } from "../board/shuffle.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";

type Cells = Pick<GridSpace, "w" | "h" | "cells" | "adj4">;

/** The part of a cell off the board. */
export const OFF_BOARD = -1;

/** Whether the cells `on` holds of are joined to one another. */
function joined(sp: Cells, on: (c: number) => boolean): boolean {
  const first = sp.cells.find(on);
  if (first === undefined) return false;
  const seen = new Set([first]);
  for (const c of seen) for (const o of sp.adj4[c]) if (on(o)) seen.add(o);
  return seen.size === sp.cells.filter(on).length;
}

/** The sides of the grid cell `c` lies on, a bit a side. */
const sidesAt = ({ w, h }: Cells, c: number): number =>
  (c < w ? 1 : 0) |
  (c % w === w - 1 ? 2 : 0) |
  (c >= w * (h - 1) ? 4 : 0) |
  (c % w === 0 ? 8 : 0);

/** Whether every cell off the board is joined to the grid's rim by others. */
function openToRim(sp: Cells, part: Int32Array): boolean {
  const off = sp.cells.filter((c) => part[c] === OFF_BOARD);
  const seen = new Set(off.filter((c) => sidesAt(sp, c) !== 0));
  for (const c of seen)
    for (const o of sp.adj4[c]) if (part[o] === OFF_BOARD) seen.add(o);
  return seen.size === off.length;
}

/** `whole`, each cell's piece, with the cells of the pieces taken off
 * {@link OFF_BOARD}; `shapeOf` is the shape of the piece on the cells `G`.
 * `null` where no cut of it leaves such a board. */
export function cutToOnce(
  sp: Cells,
  whole: Int32Array,
  shapeOf: (G: readonly number[]) => number,
  rs: RandomState,
): Int32Array | null {
  const part = whole.slice();
  const pieces = new Map<number, number[]>();
  for (const c of sp.cells) pieces.set(part[c], [...(pieces.get(part[c]) ?? []), c]);
  const shapes = new Map([...pieces].map(([k, G]) => [k, shapeOf(G)]));
  const paint = (k: number, as: number): void => {
    for (const c of pieces.get(k) ?? []) part[c] = as;
  };
  const comesOff = (k: number): boolean => {
    paint(k, OFF_BOARD);
    if (joined(sp, (c) => part[c] !== OFF_BOARD) && openToRim(sp, part)) return true;
    paint(k, k);
    return false;
  };
  // One piece comes off a time, so there are at most as many as there were.
  for (let left = pieces.size; left > 0; left--) {
    const second = [...shapes].flatMap(([k, s]) =>
      [...shapes].some(([o, t]) => o !== k && t === s) ? [k] : [],
    );
    if (second.length === 0) break;
    shuffle(second, rs);
    const gone = second.find(comesOff);
    if (gone === undefined) return null;
    shapes.delete(gone);
  }
  const reached = sp.cells.reduce(
    (s, c) => (part[c] === OFF_BOARD ? s : s | sidesAt(sp, c)),
    0,
  );
  return reached === 15 && shapes.size < pieces.size ? part : null;
}
