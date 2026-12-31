/** The `turned` segment: a board of turned pieces (`play.turns`) as upstream
 * net.c writes it, each square's wires as dealt and the walls
 * (`engine/mechanics/wires.ts`). The pieces and the walled sides are clues;
 * the way each piece is turned is the board's start. */

import { encodeWireDesc, readWires } from "../../mechanics/wires.ts";
import { sizeIn } from "../clues.ts";
import type { SegmentKind } from "../segments/segment.ts";
import { START, turnedClues, turnedGeometry } from "./turning.ts";

export type TurnedSegment = {
  readonly turned: string;
  readonly wall: string;
  /** The size of 0 and 1 at which the sides meet round the edge, which the
   * compiler writes from `play.turns`. */
  readonly wraps?: string;
};

const wrapsBy = (seg: TurnedSegment): string => {
  if (seg.wraps === undefined) throw new Error("id: turned, with no size it wraps by");
  return seg.wraps;
};

export const turned: SegmentKind<TurnedSegment> = {
  encode(seg, { sp, squares, dealt, listOf }) {
    // A tiling's space counts no rows, so the size is the board's own.
    const { w, h } = squares ?? sp;
    const wraps = sizeIn(dealt, wrapsBy(seg)) === 1;
    const g = turnedGeometry(w, h, wraps);
    const start = listOf(START);
    const tiles = Uint8Array.from(start.valueAt, (v) => Math.max(v, 0));
    const barriers = new Uint8Array(w * h);
    for (const e of listOf(seg.wall).at) barriers[g.edgeSquare[e]] |= g.edgeSide[e];
    return encodeWireDesc(tiles, barriers, w, h, wraps);
  },
  decode(seg, { r, sizes, squares, sp, out }) {
    const { w, h } = squares ?? sp;
    const wraps = sizes[wrapsBy(seg)] === 1;
    const g = turnedGeometry(w, h, wraps);
    const { tiles, barriers } = readWires(r, w, h, wraps);
    Object.assign(
      out,
      turnedClues({ piece: seg.turned, wall: seg.wall }, g, tiles, barriers),
    );
  },
};
