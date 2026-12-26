/** The `spots` segment: where the one cell of each value of a layer is. */

import { DESC_OUT_OF_RANGE, DESC_REPEATED } from "../../contract/desc-error.ts";
import { after, type SegmentKind } from "./segment.ts";

/** The cell of each value of layer `spots` from 1 to its most, in that order: its
 * column, a comma and its row, with commas between them. Each value is on one
 * cell, and every other cell holds 0. */
export interface SpotsSegment {
  readonly spots: string;
  readonly before?: string;
}

export const spots: SegmentKind<SpotsSegment> = after({
  encode(seg, { w, position }) {
    const layer = position[seg.spots];
    const cells: number[] = [];
    layer.forEach((v: number, c: number) => {
      if (v > 0) cells[v - 1] = c;
    });
    return cells.map((c) => `${c % w},${Math.floor(c / w)}`).join(",");
  },
  decode(seg, { r, board: { w, h }, bounds, position }) {
    const [, most] = bounds()[seg.spots];
    const layer = new Int32Array(w * h);
    if (most > layer.length) r.fail(DESC_OUT_OF_RANGE);
    for (let v = 1; v <= most; v++) {
      if (v > 1) r.expect(",");
      const x = r.int(0, w - 1);
      r.expect(",");
      const c = r.int(0, h - 1) * w + x;
      if (layer[c] !== 0) r.fail(DESC_REPEATED);
      layer[c] = v;
    }
    position[seg.spots] = layer;
  },
});
