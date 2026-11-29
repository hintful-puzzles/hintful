/** A planning game's desc: what its board deals and the layers of its starting
 * position, by the segments the description's `id:` lists. */

import {
  DESC_MALFORMED,
  DESC_REPEATED,
  type DescParse,
} from "../contract/desc-error.ts";
import { encodeBitmap, readBitmap } from "../game-id/bitmap.ts";
import { readDesc } from "../game-id/desc-reader.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** A segment of the desc, after `before`. */
export type PositionSegment = BitsSegment | ListSegment;

/** The values of layer `list`, an arrangement of 0 to one less than the
 * cells, in reading order with commas between them. */
interface ListSegment {
  readonly list: string;
  readonly before?: string;
}

/** A bitmap: a layer of 0 and 1, which
 * holds `once`, where given, on exactly one cell; or a `relation` the board
 * deals, a bit for each pair of cells, set where the second is in the first's
 * set. */
interface BitsSegment {
  readonly bits: string;
  readonly before?: string;
  readonly once?: number;
  readonly relation?: true;
}

/** Relations a board deals, by name: a set of cells for each cell. */
type Relations = Readonly<Record<string, readonly (readonly number[])[]>>;

/** What a desc starts a game from: the position, and what the board deals. */
export interface PositionStart<P, B> {
  readonly position: P;
  readonly dealt: B;
}

/** The desc that starts from `position` on a board that deals `dealt`. */
export function encodePosition(
  id: readonly PositionSegment[],
  { position, dealt }: PositionStart<Layers, object>,
): string {
  const bitsOf = ({ bits, relation }: BitsSegment): ArrayLike<number> => {
    if (relation !== true) return position[bits];
    const sets = (dealt as Relations)[bits];
    return sets.flatMap((set) => sets.map((_, d) => (set.includes(d) ? 1 : 0)));
  };
  return id
    .map((s) => {
      if ("list" in s) return `${s.before ?? ""}${position[s.list].join(",")}`;
      const bits = bitsOf(s);
      return `${s.before ?? ""}${encodeBitmap(bits, bits.length)}`;
    })
    .join("");
}

/** What `desc` starts a board of `size` cells from. */
export const decodePosition = (
  id: readonly PositionSegment[],
  size: number,
  desc: string,
): DescParse<PositionStart<Layers, Relations>> =>
  readDesc(desc, (r) => {
    const position: Record<string, Int32Array> = {};
    const dealt: Record<string, number[][]> = {};
    for (const s of id) {
      r.expect(s.before ?? "");
      if ("list" in s) {
        const layer = new Int32Array(size);
        const used = new Set<number>();
        for (let c = 0; c < size; c++) {
          if (c > 0) r.expect(",");
          layer[c] = r.int(0, size - 1);
          if (used.has(layer[c])) r.fail(DESC_REPEATED);
          used.add(layer[c]);
        }
        position[s.list] = layer;
        continue;
      }
      const { bits, once, relation } = s;
      if (relation === true) {
        const pairs = readBitmap(r, size * size);
        const cells = Array.from({ length: size }, (_, c) => c);
        dealt[bits] = cells.map((c) => cells.filter((d) => pairs[c * size + d] === 1));
        continue;
      }
      const layer = Int32Array.from(readBitmap(r, size));
      // A gesture finds the one cell that holds it.
      if (once !== undefined && layer.filter((v) => v === once).length !== 1)
        r.fail(DESC_MALFORMED);
      position[bits] = layer;
    }
    r.end();
    return { position, dealt };
  });
