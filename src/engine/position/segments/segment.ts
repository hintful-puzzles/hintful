/**
 * What a kind of a planning game's desc segment writes from and reads into
 * (`desc.ts` runs them, in the order the description's `id:` lists its
 * segments). A segment kind is one module of this folder, registered in
 * `desc.ts` under the key that names it.
 */

import type { DescReader } from "../../game-id/desc-reader.ts";
import type { SegmentKind as KindOf } from "../../game-id/segments.ts";
import type { BoardParams } from "../../game-id/settings/setting.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { Across } from "../network.ts";

/** Relations a board deals, by name: a set of cells for each cell. */
export type Relations = Readonly<Record<string, readonly (readonly number[])[]>>;

/** The least and the most value of each layer a `values` or `tubes` segment
 * writes, on the board being read. */
export type ValueBounds = () => Readonly<Record<string, readonly [number, number]>>;

/** What a segment writes from. */
export interface Encoding {
  /** The board's width. */
  readonly w: number;
  readonly position: Layers;
  /** What the board deals: its relations, a network's table and its sizes. */
  readonly dealt: object;
  /** The fewest moves the deal found finish the board, where it found them. */
  readonly par: number | null;
  readonly variations: readonly string[];
}

/** What a segment reads into, and against. */
export interface Decoding {
  readonly r: DescReader;
  readonly board: Pick<BoardParams, "w" | "h" | "sizes" | "variations">;
  /** How many cells the board has. */
  readonly size: number;
  /** The finished board's layers, where a list's pieces are theirs. */
  finished(): Layers;
  readonly bounds: ValueBounds;
  readonly position: Record<string, Int32Array | Float64Array>;
  readonly dealt: Record<string, number[][] | Across | number>;
  par: number | null;
  /** The checks that wait on the desc's end: a desc too long is the more
   * obvious fault. */
  readonly afterEnd: (() => void)[];
}

export type SegmentKind<S> = KindOf<S, Encoding, Decoding>;

/** A kind written after its entry's `before`, where the entry has one. */
export const after = <S extends { readonly before?: string }>(
  kind: SegmentKind<S>,
): SegmentKind<S> => ({
  encode: (seg, cx) => `${seg.before ?? ""}${kind.encode(seg, cx)}`,
  decode: (seg, cx) => {
    cx.r.expect(seg.before ?? "");
    kind.decode(seg, cx);
  },
});
