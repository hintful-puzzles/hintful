/** The `each` segment: every cell in turn, a clue of the kind `each` written
 * as the letter at its place in `letters`, its least value first, after the
 * number of the kind `number` where the cell is dealt one (upstream
 * signpost.c's arrows). A number is given once. */

import { DESC_OUT_OF_RANGE, DESC_REPEATED } from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import type { Clues } from "../board.ts";
import { type Decoding, maxOf, type SegmentKind } from "./segment.ts";

export type EachSegment = {
  readonly each: string;
  readonly letters: string;
  readonly given: string;
};

export const each: SegmentKind<EachSegment> = {
  encode(seg, { sp, listOf, deal }) {
    const lettered = listOf(seg.each);
    const numbered = listOf(seg.given);
    const least = deal.least?.[seg.each] ?? 0;
    return sp.cells
      .map((c) => {
        const n = numbered.valueAt[c];
        return `${n < 0 ? "" : n}${seg.letters[lettered.valueAt[c] - least]}`;
      })
      .join("");
  },
  decode<C extends Clues<C>>(
    seg: EachSegment,
    { r, deal, sp, clueMax, out }: Decoding<C>,
  ) {
    const least = deal.least?.[seg.each] ?? 0;
    const floor = deal.least?.[seg.given] ?? 0;
    const at: number[] = [];
    const numbers: number[] = [];
    const given = new Set<number>();
    const values = sp.cells.map((c) => {
      if (r.peekIs(isDigit)) {
        const n = r.int(floor, maxOf(clueMax, seg.given as keyof C, sp, c));
        if (given.has(n)) r.fail(DESC_REPEATED);
        given.add(n);
        at.push(c);
        numbers.push(n);
      }
      const v = seg.letters.indexOf(r.char((ch) => seg.letters.includes(ch))) + least;
      if (v > maxOf(clueMax, seg.each as keyof C, sp, c)) r.fail(DESC_OUT_OF_RANGE);
      return v;
    });
    out[seg.given as keyof C] = clueList(at, numbers, sp.cells.length);
    out[seg.each as keyof C] = clueList(sp.cells, values, sp.cells.length);
  },
};
