/** The `sticks` segment: a pile of straight sticks, from the bottom up. */

import { DESC_HIDDEN_ORDER } from "../../contract/desc-error.ts";
import { pileReadable, STICKS_SIDE, sticksOf } from "../sticks.ts";
import type { SegmentKind } from "./segment.ts";

/** The layers `sticks` of each stick's ends, a stick to a cell: each stick's
 * first end's x and y and then its second's, with commas between them, and
 * `;` between sticks. A pile whose order a player could not see is refused
 * (`pileReadable`). */
export interface SticksSegment {
  readonly sticks: readonly [string, string, string, string];
}

export const sticks: SegmentKind<SticksSegment> = {
  encode: ({ sticks: ends }, { position }) =>
    sticksOf(position, ends)
      .map(({ a, b }) => [a.x, a.y, b.x, b.y].join(","))
      .join(";"),
  decode({ sticks: ends }, { r, size, position, afterEnd }) {
    const layers = ends.map(() => new Float64Array(size));
    for (let c = 0; c < size; c++) {
      if (c > 0) r.expect(";");
      for (const [k, layer] of layers.entries()) {
        if (k > 0) r.expect(",");
        layer[c] = r.int(0, STICKS_SIDE);
      }
    }
    for (const [k, name] of ends.entries()) position[name] = layers[k];
    afterEnd.push(() => {
      if (!pileReadable(sticksOf(position, ends))) r.fail(DESC_HIDDEN_ORDER);
    });
  },
};
