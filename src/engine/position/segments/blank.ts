/** The `blank` segment: a layer the desc does not write. */

import type { SegmentKind } from "./segment.ts";

/** Layer `blank`: it starts at 0 on every cell, or at `start` where it says,
 * or where it is `board`, of the board's one value, or where it is of `faces`,
 * on each of as many faces as that size; held exactly where its domain is
 * `open`. */
export interface BlankSegment {
  readonly blank: string;
  readonly start?: number;
  readonly board?: true;
  readonly faces?: string;
  readonly open?: true;
}

function layerOf(
  seg: BlankSegment,
  size: number,
  sizes?: Readonly<Record<string, number>>,
): Int32Array | Float64Array {
  if (seg.board === true) return new Float64Array(1);
  if (seg.faces !== undefined) return new Int32Array(sizes?.[seg.faces] ?? 0);
  return seg.open === true ? new Float64Array(size) : new Int32Array(size);
}

export const blank: SegmentKind<BlankSegment> = {
  encode: () => "",
  decode(seg, { size, board, position }) {
    position[seg.blank] = layerOf(seg, size, board.sizes).fill(seg.start ?? 0);
  },
};
