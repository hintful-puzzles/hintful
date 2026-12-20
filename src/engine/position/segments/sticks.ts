/** The `sticks` segment: a pile of sticks or ropes, from the bottom up. */

import { DESC_HIDDEN_ORDER } from "../../contract/desc-error.ts";
import {
  crossingsOf,
  dotsReadable,
  pileReadable,
  STICKS_SIDE,
  sticksOf,
} from "../sticks.ts";
import type { SegmentKind } from "./segment.ts";

/** The layers `sticks` of each piece's points, a piece to a cell: each
 * point's x and y in turn, with commas between them, and `;` between pieces.
 * A pile whose order a player could not see is refused: at its crossings
 * (`pileReadable`), or, where `dots` is given, at its dots (`dotsReadable`).
 * `meets` and `dots` name the relations the segment reads off the pile, and
 * never writes: the pieces each meets, and those with a dot on each. */
export interface SticksSegment {
  readonly sticks: readonly string[];
  readonly meets?: string;
  readonly dots?: string;
}

export const sticks: SegmentKind<SticksSegment> = {
  encode: ({ sticks: layers }, { position }) =>
    sticksOf(position, layers)
      .map(({ points }) => points.map((p) => `${p.x},${p.y}`).join(","))
      .join(";"),
  decode(seg, { r, size, position, dealt, afterEnd }) {
    const layers = seg.sticks.map(() => new Float64Array(size));
    for (let c = 0; c < size; c++) {
      if (c > 0) r.expect(";");
      for (const [k, layer] of layers.entries()) {
        if (k > 0) r.expect(",");
        layer[c] = r.int(0, STICKS_SIDE);
      }
    }
    for (const [k, name] of seg.sticks.entries()) position[name] = layers[k];
    afterEnd.push(() => {
      const pile = sticksOf(position, seg.sticks);
      let meets: readonly (readonly number[])[];
      if (seg.dots === undefined) {
        if (!pileReadable(pile)) r.fail(DESC_HIDDEN_ORDER);
        meets = crossingsOf(pile);
      } else {
        const read = dotsReadable(pile);
        if (read === null) return r.fail(DESC_HIDDEN_ORDER);
        dealt[seg.dots] = read.dots.map((d) => [...d]);
        meets = read.meets;
      }
      if (seg.meets !== undefined)
        dealt[seg.meets] = meets.map((m) => [...m].sort((a, b) => a - b));
    });
  },
};
