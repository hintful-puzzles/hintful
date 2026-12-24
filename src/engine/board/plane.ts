/**
 * Points, segments and lines of points in the plane, whatever the unit: a
 * pixel, a cell or a hole. A line is a list of points joined in order.
 */

import type { Point } from "../contract/types.ts";
import { clamp } from "./clamp.ts";

export const distance = (p: Point, q: Point): number =>
  Math.hypot(p.x - q.x, p.y - q.y);

/** The point `f` of the way from `p` to `q`. */
export const between = (p: Point, q: Point, f: number): Point => ({
  x: p.x + f * (q.x - p.x),
  y: p.y + f * (q.y - p.y),
});

/** Which side of the way from `p` to `q` the point `r` lies on: twice the area
 * of the triangle of the three, above 0 on one side, below on the other and
 * 0 on the line through them. Exact for whole coordinates. */
export const turn = (p: Point, q: Point, r: Point): number =>
  (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

/** How much of the way from `a` to `b` the point of that segment nearest `p`
 * lies at. */
function nearestShare(p: Point, a: Point, b: Point): number {
  const [vx, vy] = [b.x - a.x, b.y - a.y];
  const len2 = vx * vx + vy * vy;
  return len2 === 0 ? 0 : clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / len2, 0, 1);
}

/** The point of the segment from `a` to `b` nearest `p`. */
export const nearestOnSegment = (p: Point, a: Point, b: Point): Point =>
  between(a, b, nearestShare(p, a, b));

/** The squared distance from `p` to the segment from `a` to `b`. */
export function segDist2(p: Point, a: Point, b: Point): number {
  const t = nearestShare(p, a, b);
  return (p.x - a.x - t * (b.x - a.x)) ** 2 + (p.y - a.y - t * (b.y - a.y)) ** 2;
}

/** Whether `p`, which is on the line through `a` and `b`, lies between them,
 * the two included. */
export const withinSpan = (p: Point, a: Point, b: Point): boolean =>
  Math.min(a.x, b.x) <= p.x &&
  p.x <= Math.max(a.x, b.x) &&
  Math.min(a.y, b.y) <= p.y &&
  p.y <= Math.max(a.y, b.y);

/** Whether `p` lies on the segment from `a` to `b`, its ends included. */
export const onSegment = (p: Point, a: Point, b: Point): boolean =>
  turn(a, b, p) === 0 && withinSpan(p, a, b);

/** Whether the segments `a`–`b` and `c`–`d` cross at a point inside both. */
export const segmentsCross = (a: Point, b: Point, c: Point, d: Point): boolean =>
  turn(c, d, a) * turn(c, d, b) < 0 && turn(a, b, c) * turn(a, b, d) < 0;

/** Whether the segments `a`–`b` and `c`–`d` share a point, an end on the
 * other included. */
export const segmentsTouch = (a: Point, b: Point, c: Point, d: Point): boolean =>
  segmentsCross(a, b, c, d) ||
  onSegment(a, c, d) ||
  onSegment(b, c, d) ||
  onSegment(c, a, b) ||
  onSegment(d, a, b);

/** The squared distance from `p` to `line`. */
export function lineDist2(p: Point, line: readonly Point[]): number {
  let best = segDist2(p, line[0], line[line.length > 1 ? 1 : 0]);
  for (let k = 2; k < line.length; k++)
    best = Math.min(best, segDist2(p, line[k - 1], line[k]));
  return best;
}

/** How long `line` is, or as far as its place `x`: a point's index and the way
 * to the next. */
export function lengthTo(line: readonly Point[], x = Infinity): number {
  let total = 0;
  for (let i = 0; i + 1 < line.length && i < x; i++)
    total += distance(line[i + 1], line[i]) * Math.min(1, x - i);
  return total;
}

/** The point `f` of the way along `line`, by length. */
export function pointAlong(line: readonly Point[], f: number): Point {
  let left = f * lengthTo(line);
  for (let k = 1; k < line.length; k++) {
    const len = distance(line[k], line[k - 1]);
    if (left <= len || k === line.length - 1)
      return between(line[k - 1], line[k], len > 0 ? Math.min(1, left / len) : 0);
    left -= len;
  }
  return line[0];
}

/** The points a pointer passed on its way from `from`, left out, to `to`, no
 * two as much as a few pixels apart, so that a fast drag, which reports few
 * places, skips nothing it went over. */
export function passed(from: Point, to: Point): Point[] {
  const steps = Math.max(1, Math.ceil(distance(from, to) / 3));
  return Array.from({ length: steps }, (_, i) => between(from, to, (i + 1) / steps));
}
