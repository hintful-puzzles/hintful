/** The plane geometry of ropes, each a line of points. */

import type { Point } from "../../contract/types.ts";

/** How much `q` lies left of the way from `o` to `p`, or, less than 0, right:
 * twice the area of the triangle of the three. */
export const cross = (o: Point, p: Point, q: Point): number =>
  (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);

/** How far along `p q` it crosses `y z`, or `null`. No three points of a
 * board lie on a line (`pegPoint` in `board.ts`). */
export function crossedAt(p: Point, q: Point, y: Point, z: Point): number | null {
  const [a, b] = [cross(y, z, p), cross(y, z, q)];
  if (a > 0 === b > 0) return null;
  if (cross(p, q, y) > 0 === cross(p, q, z) > 0) return null;
  return a / (a - b);
}

/** The point `f` of the way from `p` to `q`. */
export const between = (p: Point, q: Point, f: number): Point => ({
  x: p.x + f * (q.x - p.x),
  y: p.y + f * (q.y - p.y),
});

export const far = (p: Point, q: Point): number => Math.hypot(p.x - q.x, p.y - q.y);

/** How far along `line` its place `x` lies: a point's index and the way to
 * the next. */
export function lengthTo(line: readonly Point[], x: number): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length && i < x; i++)
    total += far(line[i + 1], line[i]) * Math.min(1, x - i);
  return total;
}
