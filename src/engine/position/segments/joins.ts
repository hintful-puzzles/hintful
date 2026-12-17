/** The `joins` segment: a dealt relation on a list board, as its lines. */

import { DESC_REPEATED, DESC_SELF_JOIN } from "../../contract/desc-error.ts";
import { linesOf } from "../../points/points.ts";
import { after, type Relations, type SegmentKind } from "./segment.ts";

/** A dealt relation on a list board as the pairs it joins, `a-b` with commas
 * between, the lower of each first and in order: a board's lines. A pair
 * written the other way round, or out of order, is read as the same one. */
export interface JoinsSegment {
  readonly joins: string;
  readonly before?: string;
}

export const joins: SegmentKind<JoinsSegment> = after({
  encode: (seg, { dealt }) =>
    linesOf((dealt as Relations)[seg.joins])
      .map(({ a, b }) => `${a}-${b}`)
      .join(","),
  decode(seg, { r, size, dealt }) {
    const sets = Array.from({ length: size }, () => new Set<number>());
    do {
      const a = r.int(0, size - 1);
      r.expect("-");
      const b = r.int(0, size - 1);
      if (a === b) r.fail(DESC_SELF_JOIN);
      if (sets[a].has(b)) r.fail(DESC_REPEATED);
      sets[a].add(b);
      sets[b].add(a);
    } while (r.accept(","));
    // Each point's set in order.
    dealt[seg.joins] = sets.map((set) => [...set].sort((a, b) => a - b));
  },
});
