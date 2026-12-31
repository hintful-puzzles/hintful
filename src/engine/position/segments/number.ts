/** The `number` segment: a size the desc says. */

import { sizeOf } from "../board.ts";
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
    return `${seg.before ?? ""}${sizeOf(dealt, seg.number)}`;
  },
  decode(seg, { r, dealt }) {
    r.expect(seg.before ?? "");
    dealt[seg.number] = r.int(seg.least ?? 0, seg.most ?? Number.MAX_SAFE_INTEGER);
  },
};
