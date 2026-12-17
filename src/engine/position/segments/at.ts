/** The `at` segment: the one cell a layer marks. */

import { after, type SegmentKind } from "./segment.ts";

/** The one cell where layer `at` holds `once`, as its column, a comma and
 * its row, or where `index` (a list board's), its place in the list. Every
 * other cell holds 0. */
export interface AtSegment {
  readonly at: string;
  readonly before?: string;
  readonly once: number;
  readonly index?: true;
}

export const at: SegmentKind<AtSegment> = after({
  encode(seg, { w, position }) {
    const c = position[seg.at].indexOf(seg.once);
    return seg.index === true ? `${c}` : `${c % w},${Math.floor(c / w)}`;
  },
  decode(seg, { r, board: { w, h }, position }) {
    const layer = new Int32Array(w * h);
    if (seg.index === true) layer[r.int(0, w * h - 1)] = seg.once;
    else {
      const x = r.int(0, w - 1);
      r.expect(",");
      layer[r.int(0, h - 1) * w + x] = seg.once;
    }
    position[seg.at] = layer;
  },
});
