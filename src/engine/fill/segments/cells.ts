/** The `cells` segment: a clue on every cell, each one character of the desc
 * alphabet, or of a kind whose values are letters (`deal.lettered`) the
 * letter, 0 `A`. */

import { DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import { c2n, n2c } from "../../game-id/desc-alphabet.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import type { Clues } from "../board.ts";
import { clueWord } from "../glyphs.ts";
import { type Decoding, maxOf, type SegmentKind } from "./segment.ts";

export type CellsSegment = { readonly cells: string };

export const cells: SegmentKind<CellsSegment> = {
  encode(seg, { sp, listOf, deal }) {
    const list = listOf(seg.cells);
    const lettered = deal.lettered?.includes(seg.cells) === true;
    let out = "";
    for (const c of sp.cells)
      out += lettered
        ? clueWord(deal, seg.cells, list.valueAt[c])
        : n2c(list.valueAt[c]);
    return out;
  },
  decode<C extends Clues<C>>(
    seg: CellsSegment,
    { r, deal, sp, clueMax, out }: Decoding<C>,
  ) {
    const kind = seg.cells as keyof C;
    const least = deal.least?.[seg.cells] ?? 0;
    const read = deal.lettered?.includes(seg.cells) === true ? fromA : c2n;
    const v = sp.cells.map((c) => {
      const n = read(r.char((ch) => read(ch) !== null)) ?? -1;
      if (n < least || n > maxOf(clueMax, kind, sp, c)) r.fail(DESC_OUT_OF_RANGE);
      return n;
    });
    out[kind] = clueList(sp.cells, v, sp.cells.length);
  },
};

/** A capital's place from A, `null` for any other character. */
function fromA(ch: string): number | null {
  const n = ch.charCodeAt(0) - "A".charCodeAt(0);
  return ch.length === 1 && n >= 0 && n < 26 ? n : null;
}
