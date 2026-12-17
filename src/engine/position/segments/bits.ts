/** The `bits` segment: a layer of bits, or a relation, as a bitmap. */

import { DESC_MALFORMED } from "../../contract/desc-error.ts";
import { encodeBitmap, readBitmap } from "../../game-id/bitmap.ts";
import { after, type Encoding, type Relations, type SegmentKind } from "./segment.ts";

/** A bitmap: a layer of 0 and 1, which holds `once`, where given, on exactly
 * one cell; or a `relation` the board deals, a bit for each pair of cells, set
 * where the second is in the first's set. */
export interface BitsSegment {
  readonly bits: string;
  /** Written in capitals. */
  readonly upper?: true;
  readonly before?: string;
  readonly once?: number;
  readonly relation?: true;
}

function bitsOf(
  { bits, relation }: BitsSegment,
  { position, dealt }: Encoding,
): ArrayLike<number> {
  if (relation !== true) return position[bits];
  const sets = (dealt as Relations)[bits];
  return sets.flatMap((set) => sets.map((_, d) => (set.includes(d) ? 1 : 0)));
}

export const bits: SegmentKind<BitsSegment> = after({
  encode(seg, cx) {
    const written = bitsOf(seg, cx);
    return encodeBitmap(written, written.length, seg.upper === true);
  },
  decode(seg, { r, size, position, dealt }) {
    if (seg.relation === true) {
      const pairs = readBitmap(r, size * size, seg.upper === true);
      const cells = Array.from({ length: size }, (_, c) => c);
      dealt[seg.bits] = cells.map((c) =>
        cells.filter((d) => pairs[c * size + d] === 1),
      );
      return;
    }
    const layer = Int32Array.from(readBitmap(r, size, seg.upper === true));
    // A gesture finds the one cell that holds `once`.
    if (seg.once !== undefined && layer.filter((v) => v === seg.once).length !== 1)
      r.fail(DESC_MALFORMED);
    position[seg.bits] = layer;
  },
});
