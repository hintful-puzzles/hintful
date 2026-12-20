/**
 * A planning game's start of ropes in a pile, whose order is read at their
 * dots: each rope a curve through a few points, its ends its dots, and the
 * pile such that wherever two ropes meet, which lies on top follows from the
 * dots (`sticks.ts`'s `dotsReadable`).
 *
 * The pile is laid from the bottom up, so each rope lies above every rope
 * laid before it. A rope is laid at random anywhere on the square and then
 * tied to the ropes below where it comes near them: a point it bends at is
 * moved onto a lower rope's loose dot, which then lies under it, or one of its
 * own dots onto a point a lower rope bends at, over it. Either shows it lies
 * above that rope, and so above every rope that one is shown above. It may
 * cross only ropes it is so shown above, so every crossing can be read. Of
 * the ropes that fit, the one that crosses the most is laid, so the pile is a
 * tangle and not merely a chain of ties.
 *
 * A rope is laid again where a player could not read the pile: a dot too near
 * a rope it is not on, a crossing too near a dot or another crossing or at
 * too narrow an angle, two ropes running close alongside each other, or a
 * rope bent sharply.
 */

import { retryLimit } from "../contract/retry-limit.ts";
import type { Point } from "../contract/types.ts";
import { extentOf } from "../points/points.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers } from "../solve/position-runtime.ts";
import {
  apart,
  crossingsBetween,
  dotsReadable,
  STICKS_SIDE,
  type Stick,
  type StickEnds,
  stickDistance2,
  stickThrough,
} from "./sticks.ts";

/** The start a rope deal piles. */
export interface Ropes {
  readonly pile: StickEnds;
  /** The square's units of area a rope, as the board is drawn. */
  readonly density: number;
  /** The shortest and the longest distance between a rope's dots, in
   * tiles. */
  readonly length: readonly [number, number];
}

/** How far a dot keeps from a rope it is not on, in tiles. */
const DOT_CLEAR = 0.5;
/** How far a crossing keeps from every dot, in tiles. */
const CROSS_CLEAR = 0.55;
/** How far two crossings keep apart, in tiles. */
const CROSS_APART = 0.4;
/** How near two ropes come away from where they cross or are tied, in
 * tiles. */
const RUN_CLEAR = 0.35;
/** How far from a crossing or a tie two ropes may come nearer than
 * {@link RUN_CLEAR}, in tiles. */
const RUN_NEAR = 0.6;
/** How far a rope keeps from the square's edge, in tiles. */
const EDGE_CLEARANCE = 0.35;
/** The narrowest angle two ropes cross at. */
const LEAST_ANGLE = (30 * Math.PI) / 180;
/** The most a rope turns at a point it bends at. */
const MOST_BEND = (80 * Math.PI) / 180;
/** How many ways a rope is tried before the pile is laid again. */
const TRIES_A_ROPE = 300;
/** How many ropes that fit are weighed for each one laid. */
const CHOICES = 6;
/** How far a rope's point is moved onto a dot or a bend to tie it, in
 * tiles. */
const SNAP = 1.5;

/** A rope laid, and the ropes it is shown above, through any chain of dots. */
interface Laid {
  readonly rope: Stick;
  readonly above: ReadonlySet<number>;
}

/** What laying one pile works in. */
interface Room {
  readonly rng: RandomState;
  readonly tile: number;
  readonly points: number;
  readonly length: readonly [number, number];
}

/** A tie of a rope being laid to rope `to` below, at `at`: its point `index`
 * between its dots runs through a dot of `to`, or its dot `index` (its first
 * or last point) sits on a point `to` bends at. */
interface Tie {
  readonly to: number;
  readonly at: Point;
  readonly index: number;
}

const dist = (p: Point, q: Point): number => Math.hypot(p.x - q.x, p.y - q.y);
const same = (p: Point, q: Point): boolean => p.x === q.x && p.y === q.y;
const keyOf = (p: Point): string => `${p.x},${p.y}`;

/** Whether `p` is `edge` units inside the square. */
const inside = (p: Point, edge: number): boolean =>
  p.x >= edge && p.y >= edge && p.x <= STICKS_SIDE - edge && p.y <= STICKS_SIDE - edge;

/** The points of a rope at random, `count` whole points, its dots `len` units
 * apart, the points between them swung either side of the line joining
 * them. */
function routed({ rng, points: count, tile }: Room, len: number): Point[] {
  const edge = EDGE_CLEARANCE * tile;
  const across = Math.floor(STICKS_SIDE - 2 * edge) + 1;
  const start = {
    x: edge + randomUpto(rng, across),
    y: edge + randomUpto(rng, across),
  };
  const angle = (randomUpto(rng, 3600) * Math.PI) / 1800;
  const u = { x: Math.cos(angle), y: Math.sin(angle) };
  return Array.from({ length: count }, (_, k) => {
    const swing =
      k === 0 || k === count - 1
        ? 0
        : ((randomUpto(rng, 2001) - 1000) / 1000) * 0.35 * len;
    const t = (k / (count - 1)) * len;
    return {
      x: Math.round(start.x + t * u.x - swing * u.y),
      y: Math.round(start.y + t * u.y + swing * u.x),
    };
  });
}

/** A rope laid at random anywhere, then tied where it comes near the pile, a
 * rope below once at most; `null` where it comes near none. */
function snappedRope(
  room: Room,
  laid: readonly Laid[],
  tiedAt: ReadonlySet<string>,
): { readonly points: Point[]; readonly ties: readonly Tie[] } | null {
  const { rng, points: count, length, tile } = room;
  const len = length[0] + randomUpto(rng, Math.floor(length[1] - length[0]) + 1);
  const points = routed(room, len);
  if (laid.length === 0) return { points, ties: [] };
  // A rope's loose dots, and the points it bends at that hold none.
  const loose: Tie[] = [];
  const bare: Tie[] = [];
  for (const [to, { rope }] of laid.entries())
    for (const [k, at] of rope.points.entries()) {
      if (tiedAt.has(keyOf(at))) continue;
      (k === 0 || k === rope.points.length - 1 ? loose : bare).push({
        to,
        at,
        index: k,
      });
    }
  const ties: Tie[] = [];
  for (let k = 0; k < count; k++) {
    const from = k === 0 || k === count - 1 ? bare : loose;
    let best: Tie | null = null;
    for (const t of from)
      if (
        !ties.some((o) => o.to === t.to) &&
        dist(points[k], t.at) <= SNAP * tile &&
        (best === null || dist(points[k], t.at) < dist(points[k], best.at))
      )
        best = t;
    if (best === null) continue;
    points[k] = best.at;
    ties.push({ ...best, index: k });
  }
  return ties.length === 0 ? null : { points, ties };
}

/** Whether the rope through `points` turns too sharply where it bends. */
function bentSharply(points: readonly Point[]): boolean {
  for (let k = 1; k < points.length - 1; k++) {
    const [p, q, r] = [points[k - 1], points[k], points[k + 1]];
    let bend = Math.abs(
      Math.atan2(r.y - q.y, r.x - q.x) - Math.atan2(q.y - p.y, q.x - p.x),
    );
    if (bend > Math.PI) bend = 2 * Math.PI - bend;
    if (bend > MOST_BEND) return true;
  }
  return false;
}

/** Whether rope `s` may lie on `laid`, tied by `ties`: the ropes it is then
 * shown above, and how often it crosses them, or `null` where it may not. */
function fits(
  room: Room,
  s: Stick,
  ties: readonly Tie[],
  laid: readonly Laid[],
): { readonly above: ReadonlySet<number>; readonly crossings: number } | null {
  const { tile } = room;
  if (!s.line.every((p) => inside(p, EDGE_CLEARANCE * tile))) return null;
  if (bentSharply(s.points)) return null;
  const above = new Set<number>();
  for (const { to } of ties) {
    above.add(to);
    for (const j of laid[to].above) above.add(j);
  }
  const crossings: Point[] = [];
  for (const [j, { rope: t }] of laid.entries()) {
    // A rope farther off than any clearance meets it nowhere.
    const met = apart(s, t, DOT_CLEAR * tile) ? [] : metClear(room, s, t, ties, j);
    if (met === null || (met.length > 0 && !above.has(j))) return null;
    crossings.push(...met);
  }
  const dots = [...laid.flatMap(({ rope }) => [rope.a, rope.b]), s.a, s.b];
  for (const [k, c] of crossings.entries()) {
    if (dots.some((d) => dist(c, d) < CROSS_CLEAR * tile)) return null;
    if (crossings.some((o, m) => m !== k && dist(c, o) < CROSS_APART * tile))
      return null;
  }
  return { above, crossings: crossings.length };
}

/** Where rope `s` crosses the laid rope `t`, the `j`th, or `null` where the
 * two come too near: at too narrow a crossing, alongside each other, or at a
 * dot or a bend but where they are tied. */
function metClear(
  { tile }: Room,
  s: Stick,
  t: Stick,
  ties: readonly Tie[],
  j: number,
): Point[] | null {
  const tied = ties.filter((x) => x.to === j).map((x) => x.at);
  const tiedHere = (p: Point) => ties.some((x) => same(x.at, p));
  const offBy = (p: Point, u: Stick, d: number) =>
    stickDistance2(p, u) >= (d * tile) ** 2;
  // Where two ropes are tied they meet at the dot, which is no crossing.
  const met = crossingsBetween(s, t).filter((c) =>
    tied.every((at) => dist(c.at, at) > 1),
  );
  if (met.some((c) => c.sine < Math.sin(LEAST_ANGLE))) return null;
  // Two ropes keep apart but where they cross or are tied.
  const meetAt = [...met.map((c) => c.at), ...tied];
  const away = (p: Point) => meetAt.every((m) => dist(p, m) > RUN_NEAR * tile);
  if (s.line.some((p) => away(p) && !offBy(p, t, RUN_CLEAR))) return null;
  if (t.line.some((p) => away(p) && !offBy(p, s, RUN_CLEAR))) return null;
  // Its dots and the points it bends at keep off every rope but at a tie,
  // and the dots laid keep off it.
  if (s.points.some((p) => !tied.some((at) => same(at, p)) && !offBy(p, t, DOT_CLEAR)))
    return null;
  if ([t.a, t.b].some((d) => !tiedHere(d) && !offBy(d, s, DOT_CLEAR))) return null;
  return met.map((c) => c.at);
}

/** `n` ropes laid from the bottom of the pile up, or `null` where one could
 * not be laid. */
function layOnce(room: Room, n: number): Stick[] | null {
  const laid: Laid[] = [];
  const tiedAt = new Set<string>();
  for (let k = 0; k < n; k++) {
    let best: (Laid & { ties: readonly Tie[]; crossings: number }) | null = null;
    let found = 0;
    for (let tries = 0; tries < TRIES_A_ROPE && found < CHOICES; tries++) {
      const tried = snappedRope(room, laid, tiedAt);
      if (tried === null) continue;
      const rope = stickThrough(tried.points);
      const fit = fits(room, rope, tried.ties, laid);
      if (fit === null) continue;
      found++;
      if (best === null || fit.crossings > best.crossings)
        best = { rope, ties: tried.ties, ...fit };
    }
    if (best === null) return null;
    for (const t of best.ties) tiedAt.add(keyOf(t.at));
    laid.push({ rope: best.rope, above: best.above });
  }
  return laid.map((l) => l.rope);
}

/** The layers of the pile `start` deals of `n` ropes. */
export function ropedStart(start: Ropes, n: number, rng: RandomState): Layers {
  const room: Room = {
    rng,
    tile: STICKS_SIDE / extentOf(n, start.density),
    points: start.pile.length / 2,
    length: [
      start.length[0] * (STICKS_SIDE / extentOf(n, start.density)),
      start.length[1] * (STICKS_SIDE / extentOf(n, start.density)),
    ],
  };
  const again = retryLimit("position: a pile of ropes a player can read");
  for (;;) {
    again();
    const ropes = layOnce(room, n);
    // The desc's own reading is the last word on whether the pile reads.
    if (ropes === null || dotsReadable(ropes) === null) continue;
    return Object.fromEntries(
      start.pile.map((layer, k) => [
        layer,
        Float64Array.from(ropes, (r) => r.points[k >> 1][k % 2 === 0 ? "x" : "y"]),
      ]),
    );
  }
}
