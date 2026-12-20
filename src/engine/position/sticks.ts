/**
 * Pieces in a pile, each a line through two or more points, at whole
 * coordinates on a square {@link STICKS_SIDE} units across, and each lying
 * above every piece listed before it. A piece through two points is a straight
 * stick; through more it is a rope, a smooth curve through each in turn. What
 * a board of pieces draws, what its taps hit, and what its deal and its desc
 * accept are all read off these.
 *
 * A curve is the polyline of points sampled along it ({@link curveThrough}),
 * and every test of a piece is a test of its polyline, so a stick is the
 * curve of one segment. Its points stay whole and under {@link STICKS_SIDE},
 * so every product a straight stick's crossing test takes is exact in a
 * double; a curve's samples take only `Math.sqrt`, which is correctly
 * rounded, so a desc is read alike everywhere.
 */

import type { Point } from "../contract/types.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** The side of the square a pile's coordinates are on. */
export const STICKS_SIDE = 1000;

/** The layers of a piece's points, each point's x and then its y, from its
 * first end to its second. */
export type StickEnds = readonly string[];

/** A piece, by the points it runs through, in units of the square. */
export interface Stick {
  /** The points the piece runs through, its ends first and last. */
  readonly points: readonly Point[];
  /** Its first end and its second. */
  readonly a: Point;
  readonly b: Point;
  /** The polyline the piece is drawn and tested as. */
  readonly line: readonly Point[];
}

/** The box round a polyline: its least and greatest x and y. */
interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Each polyline's box, worked out once: a pile's every pair of pieces is
 * tested on every frame, and most pairs lie far apart. */
const boxes = new WeakMap<readonly Point[], Box>();

function boxOf(line: readonly Point[]): Box {
  const known = boxes.get(line);
  if (known !== undefined) return known;
  const xs = line.map((p) => p.x);
  const ys = line.map((p) => p.y);
  const box = {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
  boxes.set(line, box);
  return box;
}

/** Whether pieces `s` and `t` lie more than `gap` apart, judged by their
 * boxes alone: `false` says nothing. */
export function apart(s: Stick, t: Stick, gap: number): boolean {
  const a = boxOf(s.line);
  const b = boxOf(t.line);
  return (
    a.x1 + gap < b.x0 || b.x1 + gap < a.x0 || a.y1 + gap < b.y0 || b.y1 + gap < a.y0
  );
}

/** How many segments a curve's polyline has between two of its points: a
 * piece crosses at most a few others in that stretch, and the segments are
 * shorter than a stick is wide at every board size. */
const SAMPLES_A_SPAN = 16;

/** The polyline of the curve through `points`: a centripetal Catmull-Rom
 * spline, which keeps close to the polygon through them and never loops
 * between two of them, its ends continued straight. Two points are a
 * straight segment, as they are. */
function curveThrough(points: readonly Point[]): Point[] {
  if (points.length <= 2) return [...points];
  const n = points.length;
  const reflected = (p: Point, q: Point): Point => ({
    x: 2 * p.x - q.x,
    y: 2 * p.y - q.y,
  });
  const all = [
    reflected(points[0], points[1]),
    ...points,
    reflected(points[n - 1], points[n - 2]),
  ];
  const out: Point[] = [points[0]];
  for (let k = 1; k < all.length - 2; k++)
    for (let s = 1; s <= SAMPLES_A_SPAN; s++)
      out.push(
        s === SAMPLES_A_SPAN
          ? all[k + 1]
          : catmullRom(all[k - 1], all[k], all[k + 1], all[k + 2], s / SAMPLES_A_SPAN),
      );
  return out;
}

/** The centripetal knot step between two points: the square root of their
 * distance. */
const knot = (p: Point, q: Point): number =>
  Math.sqrt(Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2));

/** The point `u` of the way from `p1` to `p2` on the centripetal Catmull-Rom
 * span that `p0` and `p3` bend (Barry and Goldman's form). */
function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, u: number): Point {
  const t1 = knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const t = t1 + u * (t2 - t1);
  const lerp = (p: Point, q: Point, ta: number, tb: number): Point => ({
    x: ((tb - t) * p.x + (t - ta) * q.x) / (tb - ta),
    y: ((tb - t) * p.y + (t - ta) * q.y) / (tb - ta),
  });
  const a1 = lerp(p0, p1, 0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, 0, t2);
  const b2 = lerp(a2, a3, t1, t3);
  return lerp(b1, b2, t1, t2);
}

/** The piece through `points`. */
export function stickThrough(points: readonly Point[]): Stick {
  return {
    points,
    a: points[0],
    b: points[points.length - 1],
    line: curveThrough(points),
  };
}

/** Every piece of `position`, present or not, from the bottom of the pile. */
export function sticksOf(position: Layers, layers: StickEnds): Stick[] {
  const n = position[layers[0]].length;
  return Array.from({ length: n }, (_, i) => {
    const points: Point[] = [];
    for (let k = 0; k < layers.length; k += 2)
      points.push({ x: position[layers[k]][i], y: position[layers[k + 1]][i] });
    return stickThrough(points);
  });
}

/** Twice the signed area of the triangle `p`, `q`, `r`: positive where `r` is
 * to the left of the line from `p` through `q`, 0 on it. */
const turn = (p: Point, q: Point, r: Point): number =>
  (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

/** Whether `p`, which is on the line through `a` and `b`, lies between them. */
const within = (p: Point, a: Point, b: Point): boolean =>
  Math.min(a.x, b.x) <= p.x &&
  p.x <= Math.max(a.x, b.x) &&
  Math.min(a.y, b.y) <= p.y &&
  p.y <= Math.max(a.y, b.y);

/** Whether the point `p` lies on the segment from `a` to `b`, its ends
 * included. */
const onSegment = (p: Point, a: Point, b: Point): boolean =>
  turn(a, b, p) === 0 && within(p, a, b);

/** Whether the segments `a`–`b` and `c`–`d` share a point, an end on the
 * other included. */
function segmentsMeet(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = turn(c, d, a);
  const d2 = turn(c, d, b);
  const d3 = turn(a, b, c);
  const d4 = turn(a, b, d);
  if (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  )
    return true;
  return (
    onSegment(a, c, d) || onSegment(b, c, d) || onSegment(c, a, b) || onSegment(d, a, b)
  );
}

/** Whether `p` lies on the piece `s`, its ends included. */
function onStick(p: Point, s: Stick): boolean {
  for (let k = 1; k < s.line.length; k++)
    if (onSegment(p, s.line[k - 1], s.line[k])) return true;
  return false;
}

/** Whether two pieces share a point, an end on the other included. */
function sticksMeet(s: Stick, t: Stick): boolean {
  for (let k = 1; k < s.line.length; k++)
    for (let m = 1; m < t.line.length; m++)
      if (segmentsMeet(s.line[k - 1], s.line[k], t.line[m - 1], t.line[m])) return true;
  return false;
}

/** Whether a piece has a length between each two of its points, and does not
 * cross itself. */
function wellLaid(s: Stick): boolean {
  for (let k = 1; k < s.points.length; k++)
    if (s.points[k].x === s.points[k - 1].x && s.points[k].y === s.points[k - 1].y)
      return false;
  const { line } = s;
  for (let k = 1; k < line.length; k++)
    for (let m = k + 2; m < line.length; m++)
      if (segmentsMeet(line[k - 1], line[k], line[m - 1], line[m])) return false;
  return true;
}

/** Whether a pile whose crossings show its order can be read: every piece is
 * well laid, and no end lies on another piece, which would also be so of two
 * that lie along each other. At a crossing that is no end, the piece on top
 * shows whole and the one under it breaks. */
export function pileReadable(sticks: readonly Stick[]): boolean {
  for (const [i, s] of sticks.entries()) {
    if (!wellLaid(s)) return false;
    for (const [j, t] of sticks.entries())
      if (i !== j && (onStick(s.a, t) || onStick(s.b, t))) return false;
  }
  return true;
}

/** Whether `p` is one of `s`'s points between its ends. */
const throughAt = (p: Point, s: Stick): boolean =>
  s.points.some(
    (q, k) => k > 0 && k < s.points.length - 1 && q.x === p.x && q.y === p.y,
  );

/** What a pile whose order shows at its dots reads: for each piece, the
 * pieces it meets, and those with a dot on it. */
export interface Dotted {
  readonly meets: readonly (readonly number[])[];
  readonly dots: readonly (readonly number[])[];
}

/** How near a dot comes to a piece it is not on, in units, before a player
 * could take it for one on it. A deal keeps dots farther off than this by the
 * width it draws them at. */
const DOT_CLEAR = 1;

/**
 * The pieces each piece of a pile meets, and those with a dot on it, where
 * the pile's order is read at its dots, or `null` where it cannot be read. A
 * piece's two ends are its dots. A dot is on another piece where it is one of
 * that piece's points between its ends, and else keeps clear of it; a dot is
 * on one piece at most. Where two pieces meet, which lies on top must follow
 * from the dots: from a dot of one on the other, which shows it, or through a
 * chain of pieces each shown above the next.
 */
export function dotsReadable(sticks: readonly Stick[]): Dotted | null {
  const meets = crossingsOf(sticks);
  const dots = sticks.map((): number[] => []);
  /** Each piece's pieces shown below it, directly. */
  const below = sticks.map((): number[] => []);
  for (const [i, s] of sticks.entries()) {
    if (!wellLaid(s) || !bendsClear(sticks, i)) return null;
    for (const dot of [s.a, s.b]) {
      const on = dotIsOn(sticks, i, dot);
      if (on === null) return null;
      if (on < 0) continue;
      if (dots[on].includes(i)) return null;
      dots[on].push(i);
      below[Math.max(i, on)].push(Math.min(i, on));
    }
  }
  if (!orderSettled(meets, below)) return null;
  return { meets, dots: dots.map((d) => d.sort((x, y) => x - y)) };
}

/** Whether piece `i` bends on no other piece but at its dot, and runs along
 * none of those above it, so no two pieces run along each other. */
function bendsClear(sticks: readonly Stick[], i: number): boolean {
  const s = sticks[i];
  for (const p of s.points.slice(1, -1))
    for (const [j, t] of sticks.entries())
      if (j !== i && !isEnd(p, t) && nearer(p, t, DOT_CLEAR)) return false;
  return sticks.slice(i + 1).every((t) => !alongEachOther(s, t));
}

/** The piece that piece `i`'s `dot` lies on, -1 where it lies on none, or
 * `null` where it comes near one it is not on. A dot on two pieces lies where
 * both bend, which {@link bendsClear} refuses. */
function dotIsOn(sticks: readonly Stick[], i: number, dot: Point): number | null {
  let on = -1;
  for (const [j, t] of sticks.entries()) {
    if (j === i) continue;
    if (throughAt(dot, t)) on = j;
    else if (nearer(dot, t, DOT_CLEAR)) return null;
  }
  return on;
}

/** Whether, for every two pieces that meet, a chain of pieces each shown
 * above the next by `below` shows the higher above the lower. */
function orderSettled(
  meets: readonly (readonly number[])[],
  below: readonly (readonly number[])[],
): boolean {
  for (const [i, met] of meets.entries()) {
    const shown = new Set<number>();
    const stack = [...below[i]];
    for (let j = stack.pop(); j !== undefined; j = stack.pop()) {
      if (shown.has(j)) continue;
      shown.add(j);
      stack.push(...below[j]);
    }
    if (met.some((j) => j < i && !shown.has(j))) return false;
  }
  return true;
}

/** Whether `p` is either end of `s`. */
const isEnd = (p: Point, s: Stick): boolean =>
  (p.x === s.a.x && p.y === s.a.y) || (p.x === s.b.x && p.y === s.b.y);

/** Whether two pieces have segments on one line that overlap by a length. */
function alongEachOther(s: Stick, t: Stick): boolean {
  if (apart(s, t, 0)) return false;
  for (let k = 1; k < s.line.length; k++)
    for (let m = 1; m < t.line.length; m++) {
      const [a, b, c, d] = [s.line[k - 1], s.line[k], t.line[m - 1], t.line[m]];
      if (turn(a, b, c) !== 0 || turn(a, b, d) !== 0) continue;
      const shared = [a, b, c, d].filter((p) => within(p, a, b) && within(p, c, d));
      if (shared.some((p) => p.x !== shared[0].x || p.y !== shared[0].y)) return true;
    }
  return false;
}

/** A dot on a piece: the piece whose end it is, and where. */
export interface DotOn {
  readonly of: number;
  readonly at: Point;
}

/** The dots on each piece: the ends of others at one of its points between
 * its ends. */
export function dotsOn(sticks: readonly Stick[]): readonly (readonly DotOn[])[] {
  return sticks.map((t, j) =>
    sticks.flatMap((s, i) =>
      i === j
        ? []
        : [s.a, s.b].filter((p) => throughAt(p, t)).map((at) => ({ of: i, at })),
    ),
  );
}

/** A dot that shows one piece above another: the dot of piece `of`, on piece
 * `on`. */
export interface DotLink {
  readonly of: number;
  readonly on: number;
}

/** The dots of a shortest chain that shows piece `from` lies above piece `to`,
 * from `from` down, through the pieces `present` holds; empty where none
 * does. */
export function dotChain(
  sticks: readonly Stick[],
  present: ArrayLike<number>,
  from: number,
  to: number,
): readonly DotLink[] {
  const on = dotsOn(sticks);
  // Each piece's links to the pieces a dot shows directly below it.
  const down = sticks.map((): { next: number; link: DotLink }[] => []);
  for (const [j, dots] of on.entries())
    for (const { of } of dots) {
      if (present[j] === 0 || present[of] === 0) continue;
      const link = { of, on: j };
      if (of > j) down[of].push({ next: j, link });
      else down[j].push({ next: of, link });
    }
  const via = new Map<number, { readonly back: number; readonly link: DotLink }>();
  const queue = [from];
  for (let k = 0; k < queue.length && !via.has(to); k++)
    for (const { next, link } of down[queue[k]])
      if (next !== from && !via.has(next)) {
        via.set(next, { back: queue[k], link });
        queue.push(next);
      }
  const chain: DotLink[] = [];
  for (let at = to; at !== from; ) {
    const step = via.get(at);
    if (step === undefined) return [];
    chain.unshift(step.link);
    at = step.back;
  }
  return chain;
}

/** Whether `p` comes within `d` units of the piece `s`. */
const nearer = (p: Point, s: Stick, d: number): boolean => stickDistance2(p, s) < d * d;

/** A crossing of two pieces: how far along each it is, by length, 0 at its
 * first end and 1 at its second, and the sine of the angle between them. */
export interface Crossing {
  readonly along: number;
  readonly alongOther: number;
  readonly sine: number;
  /** Where they cross, and each one's way there, a unit long. */
  readonly at: Point;
  readonly way: Point;
  readonly wayOther: Point;
}

/** Each segment's length along a polyline, and the whole. */
function lengths(line: readonly Point[]): {
  readonly each: number[];
  readonly whole: number;
} {
  const each: number[] = [];
  let whole = 0;
  for (let k = 1; k < line.length; k++) {
    const len = Math.hypot(line[k].x - line[k - 1].x, line[k].y - line[k - 1].y);
    each.push(len);
    whole += len;
  }
  return { each, whole };
}

/** Where two pieces cross, as {@link Crossing}s, where their segments meet at
 * an angle; segments along one line cross nowhere. */
export function crossingsBetween(s: Stick, t: Stick): Crossing[] {
  if (apart(s, t, 0)) return [];
  const ls = lengths(s.line);
  const lt = lengths(t.line);
  const out: Crossing[] = [];
  let before = 0;
  for (let k = 1; k < s.line.length; k++) {
    let beforeOther = 0;
    for (let m = 1; m < t.line.length; m++) {
      const c = segmentCrossing(s.line[k - 1], s.line[k], t.line[m - 1], t.line[m]);
      if (c !== null) {
        // A stick's own fraction is its crossing's, exactly as it was found.
        const along =
          ls.each.length === 1 ? c.u : (before + c.u * ls.each[k - 1]) / ls.whole;
        const alongOther =
          lt.each.length === 1 ? c.v : (beforeOther + c.v * lt.each[m - 1]) / lt.whole;
        out.push({ along, alongOther, ...c });
      }
      beforeOther += lt.each[m - 1];
    }
    before += ls.each[k - 1];
  }
  return out;
}

/** Where the segments `a`–`b` and `c`–`d` cross, as how far along each, and
 * the sine of their angle; `null` where they do not or are parallel. */
function segmentCrossing(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): {
  readonly u: number;
  readonly v: number;
  readonly sine: number;
  readonly at: Point;
  readonly way: Point;
  readonly wayOther: Point;
} | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const qx = d.x - c.x;
  const qy = d.y - c.y;
  const den = rx * qy - ry * qx;
  if (den === 0) return null;
  const u = ((c.x - a.x) * qy - (c.y - a.y) * qx) / den;
  const v = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (u < 0 || u > 1 || v < 0 || v > 1) return null;
  const r = Math.hypot(rx, ry);
  const q = Math.hypot(qx, qy);
  return {
    u,
    v,
    sine: Math.abs(den) / (r * q),
    at: { x: a.x + u * rx, y: a.y + u * ry },
    way: { x: rx / r, y: ry / r },
    wayOther: { x: qx / q, y: qy / q },
  };
}

/** Where two straight sticks cross, or `null` where they do not. */
export function crossingOf(s: Stick, t: Stick): Crossing | null {
  return crossingsBetween(s, t)[0] ?? null;
}

/** The squared distance from `p` to the segment `a`–`b`. */
function segmentDistance2(p: Point, a: Point, b: Point): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const len2 = vx * vx + vy * vy;
  const t =
    len2 > 0
      ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2))
      : 0;
  return (p.x - a.x - t * vx) ** 2 + (p.y - a.y - t * vy) ** 2;
}

/** The squared distance from `p` to the piece `s`. */
export function stickDistance2(p: Point, { line }: Stick): number {
  let best = segmentDistance2(p, line[0], line[line.length > 1 ? 1 : 0]);
  for (let k = 2; k < line.length; k++)
    best = Math.min(best, segmentDistance2(p, line[k - 1], line[k]));
  return best;
}

/** The point `t` of the way along the piece `s` by length, 0 at its first end
 * and 1 at its second. */
export function pointAlong(s: Stick, t: number): Point {
  const { line } = s;
  if (line.length === 2) {
    const { a, b } = s;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  }
  const { each, whole } = lengths(line);
  let left = t * whole;
  for (let k = 1; k < line.length; k++) {
    const len = each[k - 1];
    if (left <= len || k === line.length - 1) {
      const f = len > 0 ? Math.min(1, left / len) : 0;
      const p = line[k - 1];
      const q = line[k];
      return { x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) };
    }
    left -= len;
  }
  return s.b;
}

/** The middle of a piece, by its length. */
export const middleOf = (s: Stick): Point => pointAlong(s, 0.5);

/** Each pair of pieces that meet, as the pieces each one meets. */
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
