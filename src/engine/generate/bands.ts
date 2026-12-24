/**
 * Bands stretched round the pegs of a rectangle, laid one on another. A band is
 * pulled tight, so it is a convex polygon, with a peg at each corner and none
 * between. No two bands share a line, and no two lines meet at a peg or cross at
 * so narrow an angle that they would look like one.
 */

import { segmentsCross, turn } from "../board/plane.ts";
import type { Point } from "../contract/types.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/** A line of a band, by the pegs at its ends, the lesser index first. */
export interface BandLine {
  readonly a: number;
  readonly b: number;
}

/** The peg of index `i` on a board `w` pegs wide. */
export const pegAt = (w: number, i: number): Point => ({
  x: i % w,
  y: Math.floor(i / w),
});

/** The square of the sine of 15°, the narrowest angle two lines may make. */
const NARROW = (2 - Math.sqrt(3)) / 4;

/** The corners of the tightest band round `points`, in order round it. */
export function hull(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  const half = (side: readonly Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of side) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0)
        out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Whether lines `s` and `t` meet at a peg or cross at too narrow an angle to
 * tell apart. */
export function tooNarrow(w: number, s: BandLine, t: BandLine): boolean {
  const [p, q, r, u] = [s.a, s.b, t.a, t.b].map((i) => pegAt(w, i));
  const [vx, vy, wx, wy] = [q.x - p.x, q.y - p.y, u.x - r.x, u.y - r.y];
  const sine = vx * wy - vy * wx;
  if (sine * sine >= NARROW * (vx * vx + vy * vy) * (wx * wx + wy * wy)) return false;
  // Two lines near one direction, or near opposite ones, which at a peg they
  // share go on into each other and are not narrow.
  const along = vx * wx + vy * wy;
  if (s.a === t.a || s.b === t.b) return along > 0;
  if (s.a === t.b || s.b === t.a) return along < 0;
  return segmentsCross(p, q, r, u);
}

/** The longest line there is, squared: a line `n` long passes a peg as near as
 * `1 / n`, and a longer one would look to go to it. */
const LONGEST = 5 * 5;

/** The band round `corners`, or `null` where one of its lines has a peg between
 * its ends or is too long to tell from one that goes to a peg beside it. */
function bandRound(w: number, corners: readonly Point[]): BandLine[] | null {
  const out: BandLine[] = [];
  for (const [k, p] of corners.entries()) {
    const q = corners[(k + 1) % corners.length];
    const [dx, dy] = [p.x - q.x, p.y - q.y];
    if (gcd(dx, dy) !== 1 || dx * dx + dy * dy > LONGEST) return null;
    const [i, j] = [p.y * w + p.x, q.y * w + q.x];
    out.push({ a: Math.min(i, j), b: Math.max(i, j) });
  }
  return out;
}

/** How many bands are drawn for one, before what has been found must do. */
const DRAWS = 300;

/**
 * `count` bands round the pegs of a `w` by `h` board, from the bottom one up, or
 * `null` where no band could be added. Each is the one of `tries` that could be
 * laid that has the most corners on pegs in use, since a peg of one band alone
 * leaves nothing to work out.
 */
export function dealBands(
  { w, h, count, tries }: { w: number; h: number; count: number; tries: number },
  rs: RandomState,
): BandLine[][] | null {
  const bands: BandLine[][] = [];
  const laid: BandLine[] = [];
  const used = new Set<number>();
  for (let laying = 0; laying < count; laying++) {
    let best: BandLine[] | null = null;
    let bestScore = -1;
    for (let draw = 0, found = 0; draw < DRAWS && found < tries; draw++) {
      const points = Array.from({ length: 3 + randomUpto(rs, 3) }, () =>
        pegAt(w, randomUpto(rs, w * h)),
      );
      const corners = hull(points);
      if (corners.length < 3) continue;
      const band = bandRound(w, corners);
      if (
        band === null ||
        band.some(
          (s, k) =>
            laid.some((t) => (s.a === t.a && s.b === t.b) || tooNarrow(w, s, t)) ||
            band.slice(k + 1).some((t) => tooNarrow(w, s, t)),
        )
      )
        continue;
      found++;
      const shared = corners.filter((p) => used.has(p.y * w + p.x)).length;
      if (shared > bestScore) {
        best = band;
        bestScore = shared;
      }
    }
    if (best === null) return null;
    bands.push(best);
    laid.push(...best);
    for (const { a, b } of best) used.add(a).add(b);
  }
  return bands;
}
