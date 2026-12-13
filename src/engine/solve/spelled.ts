/** A board's spelled clue (`deal.spelled`): a record a trail, read off the
 * letters as the board loads. */

import { trailsOf } from "../generate/word-list/trails.ts";
import type { ClueList, GridSpace } from "./describe-runtime.ts";

/** Every trail of `letters` (1 for a to 26 for z, a square with none dark)
 * spelling a common word as long as one of `lengths`, as the records of a
 * clue at the board: `pos[k][c]` is square `c`'s place along trail `k`,
 * from 1, and 0 off it. */
export function spelledTrails(
  sp: GridSpace,
  letters: ClueList,
  lengths: readonly number[],
): { readonly n: number; readonly pos: readonly (readonly number[])[] } {
  const board = Uint8Array.from(sp.cells, (c) => Math.max(letters.valueAt[c], 0));
  const pos = trailsOf(sp.w, sp.h, board, lengths).map((trail) => {
    const places = new Array<number>(sp.cells.length).fill(0);
    trail.forEach((c, i) => {
      places[c] = i + 1;
    });
    return places;
  });
  return { n: pos.length, pos };
}
