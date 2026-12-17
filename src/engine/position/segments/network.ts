/** The `network` segment: a layer of wires and the barriers between them. */

import { type Network, readNetwork, writeNetwork } from "../network.ts";
import { after, type SegmentKind } from "./segment.ts";

/** The wires of layer `network` and the barriers between them, as upstream's
 * `net.c` writes them (`mechanics/wires.ts`): a hex digit a cell, then `v`
 * for a barrier on its right and `h` for one below it. */
export interface NetworkSegment extends Network {
  readonly network: string;
  readonly before?: string;
}

export const network: SegmentKind<NetworkSegment> = after({
  // A network's layer is of 0 to 15, so it is no `Float64Array`.
  encode: (seg, { w, position, dealt }) =>
    writeNetwork(seg, w, position[seg.network] as Int32Array, dealt),
  decode(seg, { r, board, position, dealt }) {
    const { wires, across } = readNetwork(r, seg, board);
    position[seg.network] = wires;
    dealt[seg.across] = across;
  },
});
