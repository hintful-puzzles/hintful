/**
 * The two segments of a board of words (upstream has no such game): the
 * `repeated` segment, each record's value written as a digit as many times
 * as the record counts, the values ascending; and the `letterRuns` segment,
 * each square's letter in reading order, `a` to `z`, a run of squares without
 * one written as how long it is.
 */

import { DESC_OUT_OF_RANGE } from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import { clueList } from "../../solve/describe-runtime.ts";
import type { Clues, FieldClue } from "../board.ts";
import { recordsOf } from "../game-id.ts";
import { type Decoding, maxOf, type SegmentKind } from "./segment.ts";

export type RepeatedSegment = { readonly repeated: string };
export type LetterRunsSegment = {
  readonly letterRuns: string;
  /** Written before the segment. */
  readonly before?: string;
};

export const repeated: SegmentKind<RepeatedSegment> = {
  encode(seg, { deal, dealt }) {
    const clue = dealt[seg.repeated as keyof typeof dealt] as FieldClue;
    const [value, count] = recordsOf(deal, seg.repeated).fields;
    const counts = clue[count] as readonly number[];
    return (clue[value] as readonly number[])
      .flatMap((v, i) => new Array<number>(counts[i]).fill(v))
      .sort((a, b) => a - b)
      .join("");
  },
  /** At least one digit, in any order, each a value a record may hold. */
  decode<C extends Clues<C>>(seg: RepeatedSegment, { r, deal, out }: Decoding<C>) {
    const { fields, keys } = recordsOf(deal, seg.repeated);
    const counts = new Map<number, number>();
    do {
      const v = Number(r.char(isDigit));
      if (!keys.some(([k]) => k === v)) r.fail(DESC_OUT_OF_RANGE);
      counts.set(v, (counts.get(v) ?? 0) + 1);
    } while (r.peekIs(isDigit));
    const values = [...counts.keys()].sort((a, b) => a - b);
    out[seg.repeated as keyof C] = {
      n: values.length,
      [fields[0]]: values,
      [fields[1]]: values.map((v) => counts.get(v) as number),
    } as FieldClue;
  },
};

const isLetter = (c: string): boolean => c.length === 1 && c >= "a" && c <= "z";
const letterValue = (c: string): number => c.charCodeAt(0) - "a".charCodeAt(0) + 1;

export const letterRuns: SegmentKind<LetterRunsSegment> = {
  encode(seg, { sp, listOf }) {
    const list = listOf(seg.letterRuns);
    let out = seg.before ?? "";
    let dark = 0;
    for (const c of sp.cells) {
      const v = list.valueAt[c];
      if (v < 0) {
        dark++;
        continue;
      }
      if (dark > 0) out += String(dark);
      dark = 0;
      out += String.fromCharCode("a".charCodeAt(0) + v - 1);
    }
    return dark > 0 ? out + String(dark) : out;
  },
  decode<C extends Clues<C>>(
    seg: LetterRunsSegment,
    { r, sp, clueMax, out }: Decoding<C>,
  ) {
    const kind = seg.letterRuns as keyof C;
    if (seg.before !== undefined) r.expect(seg.before);
    const at: number[] = [];
    const v: number[] = [];
    let i = 0;
    while (i < sp.cells.length) {
      const c = sp.cells[i];
      if (r.peekIs(isLetter)) {
        const n = letterValue(r.char());
        if (n > maxOf(clueMax, kind, sp, c)) r.fail(DESC_OUT_OF_RANGE);
        at.push(c);
        v.push(n);
        i++;
      } else i += r.int(1, sp.cells.length - i);
    }
    out[kind] = clueList(at, v, sp.cells.length);
  },
};
