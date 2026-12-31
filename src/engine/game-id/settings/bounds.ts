/** Bounds on a board's size: what the sizes alone cannot say of it, each
 * told in a sentence. */

import { noSuchTier } from "../../contract/difficulty.ts";
import { type BoardParams, puzzleWords, type SettingContext } from "./setting.ts";

type Bound = { readonly min?: number; readonly max?: number };

/** Bounds on a board's two sides together (`play.bounds`). */
export interface SizeBounds {
  readonly sum?: Bound;
  readonly area?: Bound;
  readonly shorter?: Bound;
  readonly longer?: Bound;
  /** One side alone, of a board whose two are not alike (a Penrose kite
   * patch of width 3 comes out empty at every height). */
  readonly width?: Bound;
  /** Sizes, `WxH`, with no board, either way round. */
  readonly none?: readonly string[];
}

/** What the sizes alone cannot say of a board, and of a board of a tier, by
 * the tier's index. */
export interface BoardBounds {
  readonly all: SizeBounds;
  /** Bounds a board is held to where it is dealt alone: a game ID outside
   * them loads, as one upstream's generator wrote may. */
  readonly dealt?: SizeBounds;
  readonly tiers: readonly TierBounds[];
}

/** Bounds on a board of one tier, by its index. */
export interface TierBounds extends SizeBounds {
  readonly tier: number;
}

/** Each bound's measure of a board, and the start of what a board below or
 * above it is told, which ends with the bound. */
const MEASURES: Readonly<
  Record<
    Exclude<keyof SizeBounds, "none">,
    { of(w: number, h: number): number; below: string; above: string }
  >
> = {
  width: {
    of: (w) => w,
    below: "Width must be at least",
    above: "Width must be at most",
  },
  sum: {
    of: (w, h) => w + h,
    below: "Width plus height must be at least",
    above: "Width plus height must be at most",
  },
  area: {
    of: (w, h) => w * h,
    below: "The number of squares must be at least",
    above: "The number of squares must be at most",
  },
  shorter: {
    of: Math.min,
    below: "Width and height must both be at least",
    above: "Width or height must be at most",
  },
  longer: {
    of: Math.max,
    below: "Width or height must be at least",
    above: "Width and height must both be at most",
  },
};

/** Whether board `p` is within `bounds`. */
export const within = (bounds: SizeBounds, p: BoardParams): boolean =>
  beyond(bounds, p) === null;

/** Whether board `p` is past a bound of its own tier's. */
const tierless = (tiers: readonly TierBounds[], p: BoardParams): boolean =>
  tiers.some(({ tier, ...b }) => tier === p.diff && !within(b, p));

/** What a board `p` past one of `bounds` is told, without its full stop, or
 * `null` within them. */
export function beyond(bounds: SizeBounds, p: BoardParams): string | null {
  if (bounds.none?.some((s) => s === `${p.w}x${p.h}` || s === `${p.h}x${p.w}`))
    return `There is no ${p.w}x${p.h} board`;
  for (const [name, m] of Object.entries(MEASURES)) {
    const b = bounds[name as keyof typeof MEASURES];
    if (b === undefined) continue;
    const n = m.of(p.w, p.h);
    if (b.min !== undefined && n < b.min) return `${m.below} ${b.min}`;
    if (b.max !== undefined && n > b.max) return `${m.above} ${b.max}`;
  }
  return null;
}

/** Why board `p` is refused by its game's bounds, or `null`: by any board's,
 * then, of a `full` ID, whose board is to be dealt at the tier it names, by a
 * dealt board's and its tier's. */
export function boundsRefusal(
  bounds: BoardBounds | null,
  p: BoardParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  if (bounds === null) return null;
  const { all, dealt, tiers } = bounds;
  const outside =
    beyond(all, p) ?? (full && dealt !== undefined ? beyond(dealt, p) : null);
  if (outside !== null) return `${outside}.`;
  if (full && tierless(tiers, p))
    return noSuchTier(puzzleWords(cx, p), cx.tiers[p.diff]);
  return null;
}
