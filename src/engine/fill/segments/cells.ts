/** The `cells` segment: a clue on every cell, each one character of the desc
 * alphabet, or of a kind whose values are letters (`deal.lettered`) the
 * letter. A `bracketed` one writes a number as itself, in brackets
 * from 10 up (upstream dominosa.c's). Where a cell holds a clue of a kind
 * `marks` gives a character, that character is written for it, and the cell's
 * own number is the least (upstream spokes.c's holes). */

import { DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import { c2n, n2c } from "../../game-id/desc-alphabet.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import { clueWord } from "../glyphs.ts";
import { type Decoding, maxOf, type SegmentKind } from "./segment.ts";

export type CellsSegment = {
  readonly cells: string;
  readonly bracketed?: true;
  readonly marks?: Readonly<Record<string, string>>;
};

export const cells: SegmentKind<CellsSegment> = {
  encode(seg, { sp, listOf, deal }) {
    const list = listOf(seg.cells);
    const lettered = deal.lettered?.[seg.cells] !== undefined;
    let out = "";
    const marked = Object.entries(seg.marks ?? {}).map(
      ([ch, kind]) => [ch, listOf(kind)] as const,
    );
    for (const c of sp.cells) {
      const mark = marked.find(([, at]) => at.byAt[c] >= 0);
      if (mark !== undefined) {
        out += mark[0];
        continue;
      }
      const v = list.valueAt[c];
      if (seg.bracketed === true) out += v < 10 ? String(v) : `[${v}]`;
      else out += lettered ? clueWord(deal, seg.cells, v) : n2c(v);
    }
    return out;
  },
  decode(seg: CellsSegment, { r, deal, sp, clueMax, out }: Decoding) {
    const kind = seg.cells;
    const least = deal.least?.[seg.cells] ?? 0;
    const letters = deal.lettered?.[seg.cells];
    const read = letters === undefined ? c2n : (ch: string) => letterAt(letters, ch);
    const marks = Object.entries(seg.marks ?? {});
    const marked = marks.map((): number[] => []);
    const v = sp.cells.map((c) => {
      const i = marks.findIndex(([ch]) => r.accept(ch));
      if (i >= 0) {
        marked[i].push(c);
        return least;
      }
      const max = maxOf(clueMax, kind, sp, c);
      const n =
        seg.bracketed === true
          ? readBracketed(r, max)
          : (read(r.char((ch) => read(ch) !== null)) ?? -1);
      if (n < least || n > max) r.fail(DESC_OUT_OF_RANGE);
      return n;
    });
    out[kind] = clueList(sp.cells, v, sp.cells.length);
    marks.forEach(([, k], i) => {
      out[k] = clueList(
        marked[i],
        marked[i].map(() => 0),
        sp.cells.length,
      );
    });
  },
};

/** A number as a `bracketed` segment writes it: one digit, or one of 10 to
 * `max` in brackets, which hold no smaller one. */
function readBracketed(r: DescReader, max: number): number {
  if (!r.accept("[")) return Number(r.char(isDigit));
  const n = r.int(10, max);
  r.expect("]");
  return n;
}

/** The place of `ch` in `letters`, `null` for any other character. */
function letterAt(letters: string, ch: string): number | null {
  const n = letters.indexOf(ch);
  return n < 0 ? null : n;
}
