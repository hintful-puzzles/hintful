/**
 * Floating-point plane geometry for the searches that *propose* positions of
 * points. Nothing here decides what the board accepts: every proposal is
 * re-checked with the exact `segmentsMeet` before a player sees it.
 */

import type { Point } from "../contract/types.ts";
import type { Rational } from "./points.ts";

/** Denominator for a computed position: pixel-level at the preferred tile
 * size, and far finer than any clearance the searches keep. */
const LAYOUT_DENOM = 64;

/** The typical distance between points when `n` of them share a square of side `w`.
 * Gaps are fractions of it, so they look alike at every board size (the tile
 * size shrinks as `n`, and so `w`, grows). */
export const pointSpacing = (n: number, w: number): number => w / Math.sqrt(n);

/** How far any computed position keeps from the frame, in point spacings. */
export const EDGE_GAP = 0.35;

export const units = (p: Rational): Point => ({ x: p.x / p.d, y: p.y / p.d });

export const toRational = (p: Point): Rational => ({
  x: Math.round(p.x * LAYOUT_DENOM),
  y: Math.round(p.y * LAYOUT_DENOM),
  d: LAYOUT_DENOM,
});

/** Exactly the same position, whatever the denominators. */
export const samePoint = (a: Rational, b: Rational): boolean =>
  a.x * b.d === b.x * a.d && a.y * b.d === b.y * a.d;

/** Where the lines through `a-b` and `c-d` meet. */
export function intersection(a: Point, b: Point, c: Point, d: Point): Point {
  const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  const t =
    den === 0 ? 0.5 : ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}
