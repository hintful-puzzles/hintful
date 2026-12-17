/** The `number` segment: the board's par, or a size the desc says. */

import type { SegmentKind } from "./segment.ts";

/** A number: `par`, the fewest moves the deal found finish the board, or a
 * size of the board, from `least` to `most`. One that is `optional` is left
 * out, `before` with it, where it is not known. */
export interface NumberSegment {
  readonly number: string;
  readonly least?: number;
  readonly most?: number;
  readonly before?: string;
  readonly optional?: true;
}

/** The largest par read, which only keeps it exact: nothing about a board
 * bounds its par cheaply. */
const MOST = 1_000_000;

export const number: SegmentKind<NumberSegment> = {
  encode(seg, { dealt, par }) {
    const n =
      seg.number === "par"
        ? par
        : ((dealt as Readonly<Record<string, number>>)[seg.number] ?? null);
    if (n !== null) return `${seg.before ?? ""}${n}`;
    if (seg.optional === true) return "";
    throw new Error(`position: a board with no ${seg.number}, which its desc states`);
  },
  decode(seg, cx) {
    const { r } = cx;
    if (seg.optional === true && r.peek() === null) return;
    r.expect(seg.before ?? "");
    if (seg.number === "par") cx.par = r.int(0, MOST);
    else
      cx.dealt[seg.number] = r.int(seg.least ?? 0, seg.most ?? Number.MAX_SAFE_INTEGER);
  },
};
