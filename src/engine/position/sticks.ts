/**
 * Straight sticks in a pile: each the segment between two ends, at whole
 * coordinates on a square {@link STICKS_SIDE} units across, and each lying
 * above every stick listed before it. What a board of sticks draws, what its
 * taps hit, and what its deal and its desc accept are all read off these.
 *
 * Coordinates stay whole and under {@link STICKS_SIDE}, so every product a
 * crossing test takes is exact in a double.
 */

import type { Point } from "../contract/types.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** The side of the square a pile's coordinates are on. */
export const STICKS_SIDE = 1000;

/** The layers of a stick's two ends: the first end's x and y, then the
 * second's. */
export type StickEnds = readonly [string, string, string, string];

/** A stick, by its two ends, in units of the square. */
export interface Stick {
  readonly a: Point;
  readonly b: Point;
}

/** Every stick of `position`, present or not, from the bottom of the pile. */
export const sticksOf = (position: Layers, [x1, y1, x2, y2]: StickEnds): Stick[] =>
  Array.from(position[x1], (x, i) => ({
    a: { x, y: position[y1][i] },
    b: { x: position[x2][i], y: position[y2][i] },
  }));

/** Twice the signed area of the triangle `p`, `q`, `r`: positive where `r` is
 * to the left of the line from `p` through `q`, 0 on it. */
const turn = (p: Point, q: Point, r: Point): number =>
  (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

/** Whether `p`, which is on the line through `s`, lies between its ends. */
const within = (p: Point, { a, b }: Stick): boolean =>
  Math.min(a.x, b.x) <= p.x &&
  p.x <= Math.max(a.x, b.x) &&
  Math.min(a.y, b.y) <= p.y &&
  p.y <= Math.max(a.y, b.y);

/** Whether the point `p` lies on the stick `s`, its ends included. */
const onStick = (p: Point, s: Stick): boolean =>
  turn(s.a, s.b, p) === 0 && within(p, s);

/** Whether two sticks share a point, an end on the other included. */
function sticksMeet(s: Stick, t: Stick): boolean {
  const d1 = turn(t.a, t.b, s.a);
  const d2 = turn(t.a, t.b, s.b);
  const d3 = turn(s.a, s.b, t.a);
  const d4 = turn(s.a, s.b, t.b);
  if (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  )
    return true;
  return onStick(s.a, t) || onStick(s.b, t) || onStick(t.a, s) || onStick(t.b, s);
}

/** Whether a pile can be read: every stick has a length, and no end lies on
 * another stick, which would also be so of two that lie along each other. At
 * a crossing that is no end, the stick on top shows whole and the one under
 * it breaks. */
export function pileReadable(sticks: readonly Stick[]): boolean {
  for (const [i, s] of sticks.entries()) {
    if (s.a.x === s.b.x && s.a.y === s.b.y) return false;
    for (const [j, t] of sticks.entries())
      if (i !== j && (onStick(s.a, t) || onStick(s.b, t))) return false;
  }
  return true;
}

/** Where two sticks cross, as how far along each it is, 0 at its first end
 * and 1 at its second, and the sine of the angle between them; `null` where
 * they do not cross or lie on one line. */
export function crossingOf(
  s: Stick,
  t: Stick,
): {
  readonly along: number;
  readonly alongOther: number;
  readonly sine: number;
} | null {
  const rx = s.b.x - s.a.x;
  const ry = s.b.y - s.a.y;
  const qx = t.b.x - t.a.x;
  const qy = t.b.y - t.a.y;
  const den = rx * qy - ry * qx;
  if (den === 0) return null;
  const along = ((t.a.x - s.a.x) * qy - (t.a.y - s.a.y) * qx) / den;
  const alongOther = ((t.a.x - s.a.x) * ry - (t.a.y - s.a.y) * rx) / den;
  if (along < 0 || along > 1 || alongOther < 0 || alongOther > 1) return null;
  return {
    along,
    alongOther,
    sine: Math.abs(den) / (Math.hypot(rx, ry) * Math.hypot(qx, qy)),
  };
}

/** The squared distance from `p` to the stick `s`. */
export function stickDistance2(p: Point, { a, b }: Stick): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  const t =
    len2 > 0
      ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2))
      : 0;
  return (p.x - a.x - t * vx) ** 2 + (p.y - a.y - t * vy) ** 2;
}

/** The middle of a stick. */
export const middleOf = ({ a, b }: Stick): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

/** Each pair of sticks that cross, as the sticks each one crosses. */
export function crossingsOf(sticks: readonly Stick[]): readonly (readonly number[])[] {
  const crossing = sticks.map((): number[] => []);
  for (let i = 0; i < sticks.length; i++)
    for (let j = i + 1; j < sticks.length; j++)
      if (sticksMeet(sticks[i], sticks[j])) {
        crossing[i].push(j);
        crossing[j].push(i);
      }
  return crossing;
}
