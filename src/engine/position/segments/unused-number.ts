/** The `unusedNumber` segment: a number an older desc ends with, which nothing
 * reads any more. */

import type { SegmentKind } from "./segment.ts";

/** What such a number stands after. */
export interface UnusedNumberSegment {
  readonly unusedNumber: string;
}

export const unusedNumber: SegmentKind<UnusedNumberSegment> = {
  encode: () => "",
  decode({ unusedNumber: before }, { r }) {
    if (r.peek() === null) return;
    r.expect(before);
    r.int(0, Number.MAX_SAFE_INTEGER);
  },
};
