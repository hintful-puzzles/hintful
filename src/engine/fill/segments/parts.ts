/** The `parts` segment: a clue a part of a partition read before it. */

import { need, needAt } from "../../contract/need.ts";
import { type ClueList, clueList } from "../../solve/describe-runtime.ts";
import { partitionIn } from "../clues.ts";
import { codeSaid } from "./code-said.ts";
import { type Decoding, maxOf, type SegmentKind } from "./segment.ts";

/** A clue a part of partition `parts`, in the order of the parts' first
 * cells: its kind's code (`codes`, a kind its number follows, as a stream's
 * codes say one), then its number. */
export type PartsSegment = {
  readonly parts: string;
  readonly before?: string;
  readonly codes: Readonly<Record<string, string>>;
};

/** A partition's parts in the order of their first cells, as a `parts`
 * segment writes them. */
const byFirstCell = (cells: readonly (readonly number[])[]): number[] =>
  cells.map((_, r) => r).sort((a, b) => cells[a][0] - cells[b][0]);

/** A segment's codes, each with its kind, the longest first as they are
 * read. */
const codesOf = (seg: PartsSegment) =>
  Object.entries(seg.codes)
    .map(([code, said]) => ({ code, kind: codeSaid(said).kind }))
    .sort((a, b) => b.code.length - a.code.length);

export const parts: SegmentKind<PartsSegment> = {
  encode(seg, { dealt, listOf }) {
    let out = seg.before ?? "";
    const { cells } = partitionIn(dealt, seg.parts);
    const codes = codesOf(seg);
    for (const r of byFirstCell(cells)) {
      const written = codes.flatMap(({ code, kind }) => {
        const list: ClueList = listOf(kind);
        return list.byAt[r] >= 0 ? [`${code}${list.v[list.byAt[r]]}`] : [];
      });
      // A part holds one clue, which the deal deals it.
      if (written.length !== 1)
        throw new Error(`id: part ${r} holds ${written.length} clues`);
      out += written[0];
    }
    return out;
  },
  decode(seg: PartsSegment, { r, deal, sp, clueMax, out }: Decoding) {
    if (seg.before !== undefined) r.expect(seg.before);
    const { cells } = partitionIn(out, seg.parts);
    const codes = codesOf(seg);
    const read = new Map<string, { at: number[]; v: number[] }>(
      codes.map((c) => [c.kind, { at: [], v: [] }]),
    );
    for (const part of byFirstCell(cells)) {
      const code = codes.find((c) => r.accept(c.code));
      // Refused: a character no code begins with, or the end of the desc.
      if (code === undefined) r.char(() => false);
      const { kind } = need(code, "the kind of a part's code");
      const least = deal.least?.[kind] ?? 0;
      const max = maxOf(clueMax, kind, sp, part, out);
      const got = needAt(read, kind, "the clues read of a kind");
      got.at.push(part);
      got.v.push(r.int(least, max));
    }
    for (const [kind, { at, v }] of read) {
      const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b]);
      out[kind] = clueList(
        order.map((i) => at[i]),
        order.map((i) => v[i]),
        cells.length,
      );
    }
  },
};
