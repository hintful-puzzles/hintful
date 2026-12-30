/** The `number` segment: a size the desc says. */

import type { SegmentKind } from "./segment.ts";

/** A size of the board, from `least` to `most`. */
export interface NumberSegment {
  readonly number: string;
  readonly least?: number;
  readonly most?: number;
  readonly before?: string;
}

export const number: SegmentKind<NumberSegment> = {
  encode(seg, { dealt }) {
    const n = (dealt as Readonly<Record<string, number>>)[seg.number];
    if (n === undefined)
      throw new Error(`position: a board with no ${seg.number}, which its desc states`);
    return `${seg.before ?? ""}${n}`;
  },
  decode(seg, { r, dealt }) {
    r.expect(seg.before ?? "");
    dealt[seg.number] = r.int(seg.least ?? 0, seg.most ?? Number.MAX_SAFE_INTEGER);
  },
};
