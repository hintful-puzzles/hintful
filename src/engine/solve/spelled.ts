/** A board's spelled clue (`deal.spelled`): a record a trail, read off the
 * letters as the board loads. */

import { letterChar } from "../generate/word-list/letters.ts";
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

/** The words records `of` of a spelled clue `records` spell on `letters`,
 * in capitals as the board draws its letters, alphabetical, each once: two
 * trails of one word are one word to the player. */
export function spelledWords(
  records: { readonly pos: readonly (readonly number[])[] },
  letters: ClueList,
  of: readonly number[],
): string[] {
  const words = of.map((k) => {
    const word: string[] = [];
    records.pos[k].forEach((place, c) => {
      if (place > 0) word[place - 1] = letterChar(letters.valueAt[c]);
    });
    return word.join("").toUpperCase();
  });
  return [...new Set(words)].sort();
}
