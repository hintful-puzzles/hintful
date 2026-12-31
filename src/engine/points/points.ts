/**
 * Points at coordinates the position holds, joined by straight lines: their
 * coordinates, the circle they are laid on, the lines that cross, and the
 * marks a hint puts on them.
 *
 * A coordinate is the exact fraction `x/d, y/d` in board units, so that a
 * crossing is decided in whole numbers: a drag writes a pixel over the tile
 * size, a snapped one a cell of the snap grid, the laid circle a fraction of
 * 64. `d` is each point's own.
 */

import type { MarkKind } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** A point as `x/d, y/d`: all three whole, and `d > 0`. */
export interface Rational {
  readonly x: number;
  readonly y: number;
  readonly d: number;
}

/** A line between points `a` and `b`, `a < b`. */
export interface Line {
  readonly a: number;
  readonly b: number;
}

/** The layers a point's coordinates are in: the numerators along each axis,
 * and the denominator they share. */
export type Coordinates = readonly [string, string, string];

/** The radius a point is drawn at, in pixels. */
export const POINT_RADIUS = 6;
/** How near a press must come to a point to take it, in pixels. */
export const GRAB_RADIUS = POINT_RADIUS * 2;
/** The inset of the frame round the area a point may be in, in pixels. */
export const FRAME_INSET = 2;
/** How near a point's middle may come to the board's edge, in pixels: the
 * whole point inside the frame. */
export const POINT_MARGIN = FRAME_INSET + POINT_RADIUS;
/** The tile a board of points prefers, a tile being one unit of its
 * coordinates, and the denominator of the laid circle. */
export const POINTS_TILE = 64;

/** The side of the square `n` points are on, `density` units of its area a
 * point (upstream untangle.c's `COORDLIMIT`). */
export const extentOf = (n: number, density: number): number =>
  Math.floor(Math.sqrt(n * density));

export const pointsOf = (position: Layers, [x, y, d]: Coordinates): Rational[] =>
  Array.from(position[x], (v, i) => ({ x: v, y: position[y][i], d: position[d][i] }));

/** `n` points evenly round a circle in the square of side `extent`, rounded
 * as upstream's `make_circle` rounds them: a game ID's board starts here, so
 * the rounding is part of what an ID means. */
export function circleOf(n: number, extent: number): Rational[] {
  const d = POINTS_TILE;
  const c = Math.trunc((d * extent) / 2);
  const r = Math.trunc((d * extent * 3) / 7);
  return Array.from({ length: n }, (_, i) => {
    const angle = (i * 2 * Math.PI) / n;
    return {
      x: Math.floor(c + r * Math.sin(angle) + 0.5),
      y: Math.floor(c - r * Math.cos(angle) + 0.5),
      d,
    };
  });
}

const lined = new WeakMap<readonly (readonly number[])[], readonly Line[]>();

/** The lines of a symmetric relation on the points, in order of their first
 * point and then their second: one array for one relation. */
export function linesOf(joined: readonly (readonly number[])[]): readonly Line[] {
  let lines = lined.get(joined);
  if (lines === undefined) {
    lines = joined.flatMap((set, a) => set.filter((b) => b > a).map((b) => ({ a, b })));
    lined.set(joined, lines);
  }
  return lines;
}

/**
 * Whether the segments a1-a2 and b1-b2 meet, an end on the other segment
 * included, exactly (upstream untangle.c's `cross`). It is not symmetric
 * where an end lies on a line, so every pass over the lines of a board reads
 * the later line of a pair first (`crossingPairs`). The dot products pass
 * 2^53, hence `BigInt`.
 */
export function segmentsMeet(
  a1: Rational,
  a2: Rational,
  b1: Rational,
  b2: Rational,
): boolean {
  const dot = (a: number, b: number, p: number, q: number): bigint =>
    BigInt(a) * BigInt(b) + BigInt(p) * BigInt(q);

  // b1-a1 and b2-a1, numerators only as only their signs are read, and a
  // vector perpendicular to a2-a1.
  let b1x = b1.x * a1.d - a1.x * b1.d;
  let b1y = b1.y * a1.d - a1.y * b1.d;
  let b2x = b2.x * a1.d - a1.x * b2.d;
  let b2y = b2.y * a1.d - a1.y * b2.d;
  let px = a1.y * a2.d - a2.y * a1.d;
  let py = a2.x * a1.d - a1.x * a2.d;
  let d1 = dot(b1x, px, b1y, py);
  let d2 = dot(b2x, px, b2y, py);
  // Both on one side of a1-a2.
  if ((d1 > 0n && d2 > 0n) || (d1 < 0n && d2 < 0n)) return false;

  // All on one line: whether the two overlap along it.
  if (d1 === 0n && d2 === 0n) {
    px = a2.x * a1.d - a1.x * a2.d;
    py = a2.y * a1.d - a1.y * a2.d;
    d1 = dot(b1x, px, b1y, py);
    d2 = dot(b2x, px, b2y, py);
    if (d1 < 0n && d2 < 0n) return false;
    const d3 = dot(px, px, py, py);
    if (d1 > d3 && d2 > d3) return false;
  }

  // The same the other way round, upstream's use of `b1.d` for `b2` included.
  b1x = a1.x * b1.d - b1.x * a1.d;
  b1y = a1.y * b1.d - b1.y * a1.d;
  b2x = a2.x * b1.d - b1.x * a2.d;
  b2y = a2.y * b1.d - b1.y * a2.d;
  px = b1.y * b2.d - b2.y * b1.d;
  py = b2.x * b1.d - b1.x * b2.d;
  d1 = dot(b1x, px, b1y, py);
  d2 = dot(b2x, px, b2y, py);
  return !((d1 > 0n && d2 > 0n) || (d1 < 0n && d2 < 0n));
}

/** Each pair of lines that cross, as their places in `lines`, lines that
 * share a point never crossing. */
export function crossingPairs(
  pts: readonly Rational[],
  lines: readonly Line[],
): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < lines.length; i++) {
    const e = lines[i];
    for (let j = i + 1; j < lines.length; j++) {
      const f = lines[j];
      if (f.a === e.a || f.a === e.b || f.b === e.a || f.b === e.b) continue;
      if (segmentsMeet(pts[f.a], pts[f.b], pts[e.a], pts[e.b])) out.push([i, j]);
    }
  }
  return out;
}

/** A point of a board, by its place. */
export const POINT: MarkKind<number> = { name: "point", key: (v) => `${v}` };

/** A place a point may be put. */
export const SPOT: MarkKind<Rational> = {
  name: "spot",
  key: (p) => `${p.x}/${p.d},${p.y}/${p.d}`,
};

/** A crossing of two lines, where it is, in board units. `lines` names the
 * pair, which is what tells two crossings apart: a line through another's end
 * crosses both lines there, at one place, and a sentence counts both. */
export type Crossing = Point & { readonly lines: string };

export const CROSSING: MarkKind<Crossing> = {
  name: "crossing",
  key: (c) => c.lines,
};

/** The pixel `p` is drawn at, at `ts` a unit. */
export const pixelOf = (p: Rational, ts: number): Point => ({
  x: Math.trunc((p.x * ts) / p.d),
  y: Math.trunc((p.y * ts) / p.d),
});
