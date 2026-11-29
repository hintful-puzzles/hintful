/** A planning game's desc: the layers of its starting position, by the
 * segments the description's `id:` lists. */

import { DESC_MALFORMED, type DescParse } from "../contract/desc-error.ts";
import { encodeBitmap, readBitmap } from "../game-id/bitmap.ts";
import { readDesc } from "../game-id/desc-reader.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** A segment of the desc: a layer of 0 and 1 as a bitmap, after `before`.
 * The layer holds `once`, where given, on exactly one cell. */
export interface PositionSegment {
  readonly bits: string;
  readonly before?: string;
  readonly once?: number;
}

/** The desc that starts from `p`. */
export const encodePosition = (id: readonly PositionSegment[], p: Layers): string =>
  id
    .map(
      ({ bits, before }) => `${before ?? ""}${encodeBitmap(p[bits], p[bits].length)}`,
    )
    .join("");

/** The layers `desc` starts a board of `size` cells from. */
export const decodePosition = (
  id: readonly PositionSegment[],
  size: number,
  desc: string,
): DescParse<Layers> =>
  readDesc(desc, (r) => {
    const p: Record<string, Int32Array> = {};
    for (const { bits, before, once } of id) {
      r.expect(before ?? "");
      const layer = Int32Array.from(readBitmap(r, size));
      // A gesture finds the one cell that holds it.
      if (once !== undefined && layer.filter((v) => v === once).length !== 1)
        r.fail(DESC_MALFORMED);
      p[bits] = layer;
    }
    r.end();
    return p;
  });
