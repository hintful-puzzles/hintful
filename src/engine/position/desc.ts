/** A planning game's desc: what its board deals and the layers of its starting
 * position, by the segments the description's `id:` lists. Each segment kind
 * is a module of `segments/`, in {@link SEGMENT_KINDS} by the key that names
 * it. */

import type { DescParse } from "../contract/desc-error.ts";
import { readDesc } from "../game-id/desc-reader.ts";
import { type EntryIn, segmentCodec } from "../game-id/segments.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { at } from "./segments/at.ts";
import { bits } from "./segments/bits.ts";
import { blank } from "./segments/blank.ts";
import { circle } from "./segments/circle.ts";
import { joins } from "./segments/joins.ts";
import { type ListSegment, list, turnedOn } from "./segments/list.ts";
import { network } from "./segments/network.ts";
import { number } from "./segments/number.ts";
import { paths } from "./segments/paths.ts";
import { pieces } from "./segments/pieces.ts";
import { ropes } from "./segments/ropes.ts";
import type { Decoding, Encoding, ValueBounds } from "./segments/segment.ts";
import { spots } from "./segments/spots.ts";
import { sticks } from "./segments/sticks.ts";
import { table } from "./segments/table.ts";
import { tubes } from "./segments/tubes.ts";
import { unusedNumber } from "./segments/unused-number.ts";
import { values } from "./segments/values.ts";

/** Every segment kind, by the key an `id:` entry of it holds. A kind is read
 * by the first of these keys its entry holds. */
const SEGMENT_KINDS = {
  blank,
  circle,
  sticks,
  ropes,
  joins,
  number,
  unusedNumber,
  values,
  table,
  tubes,
  at,
  spots,
  list,
  network,
  pieces,
  paths,
  bits,
};

const codec = segmentCodec<Encoding, Decoding>()(SEGMENT_KINDS);

/** The key naming a segment kind, which its entries hold. */
export type PositionSegmentKey = keyof typeof SEGMENT_KINDS;

/** A segment of the desc: an entry of the description's `id:`. */
export type PositionSegment = EntryIn<typeof SEGMENT_KINDS>;

/** The layers of the board's paths, where it has any: the compiler refuses a
 * second segment of them. */
export const pathsOf = ({ id }: { readonly id: readonly PositionSegment[] }) =>
  id.flatMap((s) => ("paths" in s ? [s] : []))[0] ?? null;

/** How the pieces of layer `layer` are turned on a board with these
 * variations, as the ID that lists them says, or `null` where they are not. */
export const turnedOf = (
  id: readonly PositionSegment[],
  layer: string,
  variations: readonly string[],
): { readonly layer: string; readonly letters: string } | null => {
  const listed = id.find((s): s is ListSegment => "list" in s && s.list === layer);
  return listed === undefined ? null : turnedOn(listed, variations);
};

/** What a desc starts a game from: the position, and what the board deals. */
export interface PositionStart<P, B> {
  readonly position: P;
  readonly dealt: B;
}

/** The desc of a board `w` wide that starts so, `dealt` with its sizes, with
 * these `variations` on. */
export const encodePosition = (
  id: readonly PositionSegment[],
  w: number,
  {
    position,
    dealt,
    variations = [],
  }: PositionStart<Layers, object> & { readonly variations?: readonly string[] },
): string => codec.encode(id, { w, position, dealt, variations });

/** What `desc` starts a board of these sizes and variations from, whose
 * finished layers `finished` gives where a list's pieces are theirs, and whose
 * free values `bounds` bounds. */
export const decodePosition = (
  id: readonly PositionSegment[],
  board: Pick<BoardParams, "w" | "h" | "sizes" | "variations">,
  desc: string,
  finished: () => Layers = () => ({}),
  bounds: ValueBounds = () => ({}),
): DescParse<PositionStart<Layers, Decoding["dealt"]>> =>
  readDesc(desc, (r) => {
    const cx: Decoding = {
      r,
      board,
      size: board.w * board.h,
      finished,
      bounds,
      position: {},
      dealt: {},
      afterEnd: [],
    };
    codec.decode(id, cx);
    r.end();
    for (const check of cx.afterEnd) check();
    return { position: cx.position, dealt: cx.dealt };
  });
