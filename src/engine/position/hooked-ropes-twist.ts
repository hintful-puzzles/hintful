/**
 * How a board of hooked ropes (`hooked-ropes.ts`) shows its contacts: each
 * pair's contacts at one point, a hook or a coil, as a twist, the two ropes
 * crossing each other along a short stretch, over and under in turn
 * (`openspec/changes/add-knots/design.md` § "The taut drawing"). A pair
 * caught `k` times crosses `2k` times there, each turn a rope round the other
 * once; where its legs leave on the sides that make that count's parity wrong,
 * as two ropes crossing straight through a hook do, once more. So every count
 * of turns has a count of crossings of its own, and the crossings alternate.
 *
 * The taut shapes put a coil's contacts at one point, so the twist's length is
 * the drawing's, in units of the hole spacing, and the rules the rope board
 * reads of it (room for one more turn, crossings crowded at one spot) are
 * read here, so that a refusal and the picture agree. Room binds a coil, a
 * pair caught twice or more at one point: a single hook is always made, and
 * where it has no room, drawn with its crossings closer.
 *
 * The taut shapes ignore pegs, so the drawing keeps the ropes off them: a
 * twist is drawn along its legs where it clears every peg, and a rope goes
 * round another's peg it would run across, each keeping every crossing the
 * shapes count (`openspec/changes/add-knots/design.md` § "The taut drawing").
 */

import type { Point } from "../contract/types.ts";
import type { HookedBoard, Rope, Shapes } from "./hooked-ropes.ts";

/** How much of a twist's length each of its contacts takes up, and the
 * ropes' coming in and going out one more: the length the rules read. */
const TURN_LENGTH = 0.3;

/** How far apart a twist's crossings are drawn where there is room. */
const CROSSING_GAP = 0.3;

/** The step a coil's drawn length is tried at, from the longest down. */
const LENGTH_STEP = 0.05;

/** How far either rope of a twist swings from its middle line. */
const SWAY = 0.12;

/** A peg's radius, which a twist and another rope's strand keep clear of. */
export const PEG_RADIUS = 0.22;

/** An empty hole's radius, which a twist keeps clear of where it can. */
export const HOLE_RADIUS = 1 / 6;

/** Half a rope's width with its edge. */
const ROPE_HALF = 0.06;

/** How far a twist's middle line keeps from a peg: its radius, the strands'
 * sway and a rope's half width. */
const PEG_CLEAR = PEG_RADIUS + SWAY + ROPE_HALF;

/** How far a twist's crossings keep from an empty hole, where they can: its
 * radius and both ropes' half width. Its strands may pass over a hole between
 * crossings, as a twist's whole stretch seldom fits between holes. */
const HOLE_CLEAR = HOLE_RADIUS + 2 * ROPE_HALF;

/** How far apart two twists' middle lines keep, where they can: both
 * strands' sway and a rope's width. */
const TWIST_CLEAR = 2 * (SWAY + ROPE_HALF);

/** How far a strand keeps from another rope's peg, going round it: the peg,
 * a rope's half width and a gap the eye can see. */
const ROUND_PEG = PEG_RADIUS + ROPE_HALF + 0.05;

/** How far a twist's middle line keeps from another rope, where it can: both
 * strands' sway and a rope's width, so the rope does not weave through it. */
const ROPE_CLEAR = SWAY + 2 * ROPE_HALF;

/** The most of another rope a twist's stretch may have within
 * {@link ROPE_CLEAR} of it, where it can: what a rope crossing it at about
 * forty degrees has, so a rope that runs along it is too much. */
const ROPE_ALONG = 3 * ROPE_CLEAR;

/** How much further a twist may be drawn than the nearest place it clears
 * every peg, to keep its crossings clear of an empty hole: past that, it
 * sits over the hole. */
const HOLE_SHIFT = 0.6;

/** The steps along a leg a twist is tried at, and the furthest. */
const SHIFT_STEP = 0.05;
const SHIFT_MOST = 1.2;

/** Where between two crossings a strand is sampled, as fractions of the
 * stretch: none at the crossing midway, which one segment holds. */
const SAMPLES = [0, 1 / 12, 3 / 12, 5 / 12, 7 / 12, 9 / 12, 11 / 12];

/** Two contacts closer than this lie at one point of the taut shapes. */
const AT_ONE = 1e-3;

/** A drawn rope: its points, and for each segment from a point to the next,
 * the rope it crosses there in a twist and whether it lies over it there, or
 * `null` where the pair's height order says. */
export interface TwistedStrand {
  readonly at: readonly Point[];
  readonly over: readonly ({ readonly rope: number; readonly over: boolean } | null)[];
}

/** One pair's contacts at one point, drawn as a twist. */
export interface Twist {
  /** The two ropes, the first the lower. */
  readonly ropes: readonly [number, number];
  /** The point of its contacts in the taut shapes. */
  readonly point: Point;
  /** The point it is drawn round: its contacts', or along a leg clear of
   * the pegs and holes there. */
  readonly center: Point;
  /** Whether it is drawn clear of every peg. */
  readonly clear: boolean;
  /** How far its crossings reach either way of its center. */
  readonly reach: number;
  /** How far it is drawn either way of its center: its reach, or less
   * where a single hook has no room. */
  readonly half: number;
  /** Its middle line, from one end to the other. */
  readonly stretch: readonly [Point, Point];
  /** How many times the two ropes cross in it. */
  readonly crossings: number;
  /** How many contacts it holds. */
  readonly contacts: number;
  /** Each rope's indexes in its own contacts, first to last along it. */
  readonly spans: readonly [readonly [number, number], readonly [number, number]];
  /** Each rope's points along the twist, in its own direction, with whether
   * it lies over the other at each segment that leaves a point. */
  readonly strands: readonly [readonly Point[], readonly Point[]];
  readonly tops: readonly [readonly (boolean | null)[], readonly (boolean | null)[]];
  /** The vertex before and after it along each rope: a socket or another
   * twist's center, as a rope's shape gives them. */
  readonly legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]];
}

/** A neighbor of a twist along a rope: where it is, and whether it is the
 * rope's socket. */
export interface Leg {
  readonly at: Point;
  readonly socket: boolean;
}

const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
const scale = (p: Point, f: number): Point => ({ x: p.x * f, y: p.y * f });
const len = (p: Point): number => Math.hypot(p.x, p.y);
const dist = (p: Point, q: Point): number => len(sub(p, q));
const crossOf = (p: Point, q: Point): number => p.x * q.y - p.y * q.x;

/** How far `p` lies from the segment from `a` to `b`. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const ab = sub(b, a);
  const l2 = ab.x ** 2 + ab.y ** 2;
  const t =
    l2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / l2));
  return dist(p, add(a, scale(ab, t)));
}

/** How many times the polyline `s` crosses the polyline `t`. */
function crossCount(s: readonly Point[], t: readonly Point[]): number {
  let n = 0;
  for (let i = 0; i + 1 < s.length; i++)
    for (let j = 0; j + 1 < t.length; j++) {
      const d = crossOf(sub(s[i + 1], s[i]), sub(t[j + 1], t[j]));
      if (Math.abs(d) < 1e-12) continue;
      const u = crossOf(sub(t[j], s[i]), sub(t[j + 1], t[j])) / d;
      const v = crossOf(sub(t[j], s[i]), sub(s[i + 1], s[i])) / d;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) n++;
    }
  return n;
}

/** How far the segments `a b` and `c d` come to each other. */
function segmentsApart(a: Point, b: Point, c: Point, d: Point): number {
  if (crossCount([a, b], [c, d]) > 0) return 0;
  return Math.min(
    segmentDistance(a, c, d),
    segmentDistance(b, c, d),
    segmentDistance(c, a, b),
    segmentDistance(d, a, b),
  );
}

/** How much of the segment `p q` lies within `r` of the segment `y z`. The
 * distance is convex along `p q`, so the part within is one stretch: its
 * nearest point found by thirds, and each end of it by halves. */
function lengthWithin(p: Point, q: Point, y: Point, z: Point, r: number): number {
  const at = (t: number) => add(p, scale(sub(q, p), t));
  const far = (t: number) => segmentDistance(at(t), y, z);
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const [u, v] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
    if (far(u) < far(v)) hi = v;
    else lo = u;
  }
  const mid = (lo + hi) / 2;
  if (far(mid) >= r) return 0;
  const edge = (out: number) => {
    if (far(out) < r) return out;
    let [inner, outer] = [mid, out];
    for (let i = 0; i < 30; i++) {
      const t = (inner + outer) / 2;
      if (far(t) < r) inner = t;
      else outer = t;
    }
    return inner;
  };
  return (edge(1) - edge(0)) * dist(p, q);
}

/** What a twist is drawn clear of: the pegs, and where it can, the empty
 * holes and the twists already placed. */
interface Around {
  readonly pegs: readonly Point[];
  readonly holes: readonly Point[];
  readonly twists: (readonly [Point, Point])[];
}

/** Whether `p` lies strictly inside the triangle `a b c`. */
function inside(p: Point, a: Point, b: Point, c: Point): boolean {
  const d = [
    crossOf(sub(b, a), sub(p, a)),
    crossOf(sub(c, b), sub(p, b)),
    crossOf(sub(a, c), sub(p, c)),
  ];
  return d.every((x) => x > 1e-9) || d.every((x) => x < -1e-9);
}

function unit(v: Point): Point | null {
  const n = len(v);
  return n < 1e-9 ? null : scale(v, 1 / n);
}

/** Each run of a rope's contacts on one other rope at one point, as indexes
 * into its contacts, first to last. */
function runsOf(
  board: HookedBoard,
  shapes: Shapes,
  a: number,
): { other: number; from: number; to: number }[] {
  const rope = board.ropes[a];
  const shape = shapes[a];
  if (rope === null || shape === null) return [];
  const runs: { other: number; from: number; to: number }[] = [];
  rope.hooks.forEach((h, i) => {
    const last = runs[runs.length - 1];
    if (
      last !== undefined &&
      last.to === i - 1 &&
      last.other === h.rope &&
      dist(shape[i + 1], shape[last.from + 1]) < AT_ONE
    )
      last.to = i;
    else runs.push({ other: h.rope, from: i, to: i });
  });
  return runs;
}

/** Rope `a`'s neighbors of its contacts `from` to `to`, before and after. */
function legsOf(shape: readonly Point[], from: number, to: number): [Leg, Leg] {
  return [
    { at: shape[from], socket: from === 0 },
    { at: shape[to + 2], socket: to + 2 === shape.length - 1 },
  ];
}

/** Where rope `b` holds rope `a`'s contacts `from` to `to`: its first and
 * last index of them, and whether it meets them in `a`'s order. */
function heldOn(
  ra: Rope,
  rb: Rope,
  from: number,
  to: number,
): { bFrom: number; bTo: number; bForward: boolean } | null {
  const onB = ra.hooks
    .slice(from, to + 1)
    .map(({ id }) => rb.hooks.findIndex((h) => h.id === id));
  if (onB.some((i) => i < 0)) return null;
  const bFrom = Math.min(...onB);
  // One contact: by its legs, each crossing a's leg the other way.
  const bForward =
    onB.length > 1
      ? onB[0] < onB[onB.length - 1]
      : (rb.hooks[bFrom].overLeg === 0) !== (ra.hooks[from].overLeg === 0);
  return { bFrom, bTo: Math.max(...onB), bForward };
}

/** How far a twist of `k` contacts and `m` crossings reaches either way of
 * its center: a turn's length for each contact and one more, and one more
 * where that count and `m` differ in parity, as the legs set it. Its
 * crossings are spread along that, so a coil's come closer the more turns it
 * has, and its length is what the rules that read room have always read. */
const reachOf = (k: number, m: number): number =>
  (((k + 1) % 2 === m % 2 ? k + 1 : k + 2) * TURN_LENGTH) / 2;

/** The two strands of a twist of `m` crossings from `y` to `z`, the first
 * starting on side `side` (1 its left) and lying over at crossing `i` where
 * `over(i)` says, and for each point, whether the segment leaving it lies
 * over the other strand. */
function strandsOf(
  y: Point,
  z: Point,
  m: number,
  side: number,
  over: (i: number) => boolean,
): { pts: [Point[], Point[]]; tops: [(boolean | null)[], (boolean | null)[]] } {
  const u = unit(sub(z, y)) ?? { x: 1, y: 0 };
  const n = { x: -u.y, y: u.x };
  const pts: [Point[], Point[]] = [[], []];
  const tops: [(boolean | null)[], (boolean | null)[]] = [[], []];
  const push = (t: number, top: boolean | null) => {
    const p = add(y, scale(sub(z, y), t));
    const off = side * SWAY * Math.cos(Math.PI * m * t);
    pts[0].push(add(p, scale(n, off)));
    pts[1].push(add(p, scale(n, -off)));
    tops[0].push(top);
    tops[1].push(top === null ? null : !top);
  };
  for (let i = 0; i < m; i++) for (const f of SAMPLES) push((i + f) / m, over(i));
  push(1, null);
  return { pts, tops };
}

/** A twist's axis at `center`: straight, from the side the ropes come in
 * on to the side they leave by, where their legs alternate round the
 * contacts no bend lies better; and the side, 1 its left, of the first
 * rope's leg in and its leg out. */
function axisOf(
  center: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  bForward: boolean,
): { axis: Point; sIn: number; sOut: number } {
  const [bIn, bOut] = bForward ? legs[1] : [legs[1][1], legs[1][0]];
  const toward = (l: Leg) => unit(sub(l.at, center));
  const d1 = toward(legs[0][0]) ?? { x: -1, y: 0 };
  const d2 = toward(bIn) ?? scale(d1, -1);
  const e1 = toward(legs[0][1]) ?? scale(d1, -1);
  const e2 = toward(bOut) ?? scale(d2, -1);
  const axis = unfoldedAxis(
    unit(sub(add(e1, e2), add(d1, d2))) ?? { x: -d1.y, y: d1.x },
    [d1, d2],
    [e1, e2],
  );
  return {
    axis,
    sIn: crossOf(axis, d1) >= 0 ? 1 : -1,
    sOut: crossOf(axis, e1) >= 0 ? 1 : -1,
  };
}

/** `axis`, or where a rope's leg lies behind the end of the stretch it
 * joins, the way that turns the ropes least into and out of it. Two ropes
 * each bent round the other, a hook of two V's, come in from opposite sides:
 * the sum of their legs' ways, one rope's against the other's, then points
 * nowhere in particular, and one rope came in at the stretch's far end. */
function unfoldedAxis(
  axis: Point,
  ins: readonly Point[],
  outs: readonly Point[],
): Point {
  // Each rope comes in against the axis and leaves along it.
  const worst = (a: Point) =>
    Math.min(
      ...ins.map((d) => -(d.x * a.x + d.y * a.y)),
      ...outs.map((e) => e.x * a.x + e.y * a.y),
    );
  if (worst(axis) >= FOLD_COS) return axis;
  // The least of four cosines is greatest along one of the ways, or where
  // two of them are equal, along the two's bisector.
  const ways = [...ins.map((d) => scale(d, -1)), ...outs];
  let best = axis;
  for (const [i, a] of ways.entries())
    for (const b of [a, ...ways.slice(i + 1).map((w) => unit(add(a, w)))])
      if (b !== null && worst(b) > worst(best)) best = b;
  return best;
}

/** How far a twist at `center` may reach before it meets a neighbor: a
 * peg, or halfway to the next contact. */
function roomAt(center: Point, legs: readonly (readonly [Leg, Leg])[]): number {
  let room = Number.POSITIVE_INFINITY;
  for (const pair of legs)
    for (const leg of pair) {
      const d = dist(leg.at, center);
      room = Math.min(room, leg.socket ? d - PEG_RADIUS : d / 2);
    }
  return room;
}

/** The pegs and the empty holes of `board`. */
function socketsOf(board: HookedBoard): Around {
  const pegged = new Set(board.ropes.flatMap((r) => r?.ends ?? []));
  const pegs: Point[] = [];
  const holes: Point[] = [];
  for (const [s, p] of board.sockets.entries()) {
    if (pegged.has(s)) pegs.push(p);
    else holes.push(p);
  }
  return { pegs, holes, twists: [] };
}

/** A twist's place: the point it is drawn round, its axis and the sides its
 * first rope comes in and leaves by, how many times the ropes cross in it and
 * how far either way of its center those reach. */
interface Placed {
  readonly center: Point;
  readonly axis: Point;
  readonly sIn: number;
  readonly sOut: number;
  readonly m: number;
  readonly reach: number;
  /** How far either way of its center it may be drawn, at most. */
  readonly most: number;
}

/** The twist of `k` contacts placed round `center`. */
function placedAt(
  center: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  bForward: boolean,
  k: number,
): Placed {
  const { axis, sIn, sOut } = axisOf(center, legs, bForward);
  // A strand ends on the side it started where the crossings are even.
  const m = sIn === sOut ? 2 * k : 2 * k + 1;
  const reach = reachOf(k, m);
  return { center, axis, sIn, sOut, m, reach, most: reach };
}

/** Whether the ropes drawn through `c` in place of their contacts' `point`
 * cross every other rope as often as their taut shapes do there, and pass no
 * peg on another side: so the twist moved along a leg shows the same board. */
function faithful(
  point: Point,
  c: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  others: readonly (readonly Point[])[],
  pegs: readonly Point[],
): boolean {
  for (const [before, after] of legs) {
    const was = [before.at, point, after.at];
    const now = [before.at, c, after.at];
    for (const line of others)
      if (crossCount(was, line) !== crossCount(now, line)) return false;
    for (const peg of pegs)
      if (inside(peg, before.at, point, c) || inside(peg, point, after.at, c))
        return false;
  }
  return true;
}

/** A place a twist is tried at, and how far it is from the twist's point. */
interface Try {
  readonly c: Point;
  readonly d: number;
}

/** The places round each peg near `point` a twist hemmed in by it is tried
 * at, nearest first, where no place along its legs clears the pegs: a peg its
 * contacts are pulled to, at a rope's foot, is no place along a leg away. */
function ringTries(
  point: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  pegs: readonly Point[],
): Try[] {
  const tries: Try[] = [];
  for (const peg of pegs) {
    if (dist(peg, point) > PEG_CLEAR) continue;
    // Round one of the pair's own pegs, only on the side its rope leaves
    // by: behind the peg, the rope would run on past its own end.
    const leaves = legs.flatMap(([l0, l1]) =>
      [
        [l0, l1],
        [l1, l0],
      ].flatMap(([s, o]) => {
        const u = s.socket && dist(s.at, peg) < AT_ONE ? unit(sub(o.at, peg)) : null;
        return u === null ? [] : [u];
      }),
    );
    for (let r = PEG_CLEAR; r <= PEG_CLEAR + SHIFT_MOST / 2 + 1e-9; r += SHIFT_STEP)
      for (let i = 0; i < RING_STEPS; i++) {
        const t = (2 * Math.PI * i) / RING_STEPS;
        const off = { x: Math.cos(t), y: Math.sin(t) };
        if (leaves.some((u) => u.x * off.x + u.y * off.y <= 0)) continue;
        const c = add(peg, scale(off, r));
        tries.push({ c, d: dist(c, point) });
      }
  }
  return tries.sort((p, q) => p.d - q.d);
}

/** How many places round a peg a ring is tried at. */
const RING_STEPS = 24;

/** The places a twist at `point` is tried at, nearest first: there, then
 * along each of its four legs, short of the leg's far end. */
function triesOf(
  point: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
): Try[] {
  const tries: Try[] = [{ c: point, d: 0 }];
  for (let d = SHIFT_STEP; d <= SHIFT_MOST + 1e-9; d += SHIFT_STEP)
    for (const leg of legs.flat()) {
      const away = unit(sub(leg.at, point));
      if (away !== null && d <= dist(leg.at, point) - PEG_CLEAR)
        tries.push({ c: add(point, scale(away, d)), d });
    }
  return tries;
}

/** What a twist placed at `p` keeps clear of in `around`. */
function clearances(around: Around) {
  const ends = (p: Placed) => [
    sub(p.center, scale(p.axis, p.reach)),
    add(p.center, scale(p.axis, p.reach)),
  ];
  return {
    pegs: (p: Placed) => {
      const [y, z] = ends(p);
      return around.pegs.every((q) => segmentDistance(q, y, z) >= PEG_CLEAR);
    },
    // Each strand's ends far enough from every peg that a rope leaving
    // there can be drawn round it.
    roundable: (p: Placed) => {
      const n = scale({ x: -p.axis.y, y: p.axis.x }, SWAY);
      return ends(p)
        .flatMap((e) => [add(e, n), sub(e, n)])
        .every((x) => around.pegs.every((q) => dist(q, x) > ROUND_PEG + 0.01));
    },
    // A rope crossing the twist at its end, where the strands part, reads
    // as one of them, however steeply it crosses.
    ropes: (p: Placed, lines: readonly (readonly Point[])[]) => {
      const [y, z] = ends(p);
      return lines.every((line) => {
        let near = 0;
        for (let i = 1; i < line.length; i++) {
          if (
            segmentDistance(y, line[i - 1], line[i]) < ROPE_CLEAR ||
            segmentDistance(z, line[i - 1], line[i]) < ROPE_CLEAR
          )
            return false;
          // Most of a rope lies far from the twist, which no search need show.
          if (segmentsApart(line[i - 1], line[i], y, z) < ROPE_CLEAR)
            near += lengthWithin(line[i - 1], line[i], y, z, ROPE_CLEAR);
        }
        return near <= ROPE_ALONG;
      });
    },
    holes: (p: Placed) => {
      const [y, z] = ends(p);
      return Array.from({ length: p.m }, (_, i) =>
        add(y, scale(sub(z, y), (i + 0.5) / p.m)),
      ).every((x) => around.holes.every((q) => dist(q, x) >= HOLE_CLEAR));
    },
    twists: (p: Placed) => {
      const [y, z] = ends(p);
      return around.twists.every(([u, v]) => segmentsApart(y, z, u, v) >= TWIST_CLEAR);
    },
  };
}

/** Whether a twist placed at `p` folds a rope back over itself. Each rope
 * comes into the stretch at its start and leaves at its end, so a leg that
 * lies behind the end it joins turns the rope back alongside the twist: as a
 * hook at one rope's peg drawn along the other rope's leg does, that rope
 * running past its peg to the twist and back. */
function foldsOf(
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  bForward: boolean,
): (p: Placed) => boolean {
  const ins = [legs[0][0], bForward ? legs[1][0] : legs[1][1]];
  const outs = [legs[0][1], bForward ? legs[1][1] : legs[1][0]];
  return (p) => {
    const y = sub(p.center, scale(p.axis, p.most));
    const z = add(p.center, scale(p.axis, p.most));
    const sharp = (from: Point, to: Point) => {
      const u = unit(sub(to, from));
      return u !== null && u.x * p.axis.x + u.y * p.axis.y < FOLD_COS;
    };
    return ins.some((l) => sharp(l.at, y)) || outs.some((l) => sharp(z, l.at));
  };
}

/** How sharply a rope may turn into or out of a twist's stretch, as the
 * cosine of the angle: past 120 degrees, its leg runs back alongside the
 * twist. */
const FOLD_COS = -0.5;

/** Where a twist of `k` contacts at `point` is drawn: there, or the nearest
 * place along one of its four legs where its stretch keeps clear of every
 * peg and folds no rope back over it, and where it can, with room to its
 * neighbors along both ropes, clear of the twists placed before it, of the
 * other ropes and its crossings of every empty hole, the board drawn through
 * it the same. Clearing a rope or a hole moves it no more than
 * {@link HOLE_SHIFT} further than clearing the pegs does. Where no place
 * along a leg clears the pegs, a single hook is drawn at the nearest round a
 * peg its point is pulled to, then at half its length; one that clears no
 * peg either way is drawn at its point. */
function placeOf(
  point: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  bForward: boolean,
  k: number,
  around: Around,
  others: readonly (readonly Point[])[],
): { placed: Placed; clear: boolean } {
  // A single hook may be drawn shorter where it has no room ({@link halfOf}),
  // so where no place clears the pegs at its length, one may at half of it,
  // as a hook on its pair's peg needs: at a third, its crossings ran
  // together. Round a peg for a single hook only: a coil's room reads where
  // it is drawn, and a coil drawn off its ropes' lines would have room it
  // lacks. A place that folds a rope back over the twist only where every
  // place does.
  const rings = k > 1 ? [] : [ringTries(point, legs, around.pegs)];
  const placing = { point, legs, around, others, single: k === 1 };
  const folds = foldsOf(legs, bForward);
  const clearOf = clearances(around);
  // What a place must be, strictest first: a single hook, which may be drawn
  // shorter or round a peg, is first sought clear of the holes and the other
  // ropes near it.
  const clean = (p: Placed) =>
    !folds(p) && clearOf.holes(p) && clearOf.ropes(p, others);
  const musts: { far: number; must: (p: Placed) => boolean }[] = [
    ...(k > 1 ? [] : [{ far: HOLE_SHIFT, must: clean }]),
    { far: Number.POSITIVE_INFINITY, must: (p) => !folds(p) },
    { far: Number.POSITIVE_INFINITY, must: () => true },
  ];
  const sets = [triesOf(point, legs), ...rings];
  // A place's axis and crossings are the same on every pass and length.
  const full = new Map<Point, Placed>();
  const fullAt = (c: Point): Placed => {
    const known = full.get(c);
    if (known !== undefined) return known;
    const placed = placedAt(c, legs, bForward, k);
    full.set(c, placed);
    return placed;
  };
  for (const { far, must } of musts)
    for (const f of k > 1 ? [1] : SHORTER)
      for (const tries of sets) {
        const at = (c: Point): Placed => {
          const placed = fullAt(c);
          return f === 1 ? placed : { ...placed, most: placed.reach * f };
        };
        const near = tries.filter(({ d }) => d <= far);
        const placed = nearestPlace(placing, at, near, must);
        if (placed !== null) return { placed, clear: true };
      }
  return { placed: placedAt(point, legs, bForward, k), clear: false };
}

/** What a twist's place is chosen by: its contacts' point, its legs, what it
 * keeps clear of, the other ropes it must cross as before, and whether it is
 * a single hook. */
interface Placing {
  readonly point: Point;
  readonly legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]];
  readonly around: Around;
  readonly others: readonly (readonly Point[])[];
  readonly single: boolean;
}

/** What a place `p` that clears the pegs clears besides, as bits, the
 * first the weightiest ({@link nearestPlace}); ropes and holes only where it
 * lies `near`, no more than {@link HOLE_SHIFT} past the nearest such place. */
function scoreOf(
  { legs, others, single }: Placing,
  clearOf: ReturnType<typeof clearances>,
  p: Placed,
  near: boolean,
): number {
  const room = roomAt(p.center, legs) >= p.reach;
  const holes = near && clearOf.holes(p);
  return (
    ((single ? holes : room) ? 16 : 0) +
    (clearOf.roundable(p) ? 8 : 0) +
    (near && clearOf.ropes(p, others) ? 4 : 0) +
    (clearOf.twists(p) ? 2 : 0) +
    ((single ? room : holes) ? 1 : 0)
  );
}

/** The nearest place of `tries` that clears the pegs, drawn as long as
 * `at` says it may be, is drawn faithfully and is what `must` asks, by what
 * else it clears: room first, then a rope round a peg beside
 * it, the other ropes, the other twists, and the holes; or `null`. A single
 * hook puts the holes first and room last: where it lacks room it is only
 * drawn shorter, but over a hole it hides a place an end may be moved to
 * (the fourth hint reading's C4, over the ringed hole). */
function nearestPlace(
  placing: Placing,
  at: (c: Point) => Placed,
  tries: readonly Try[],
  must: (p: Placed) => boolean,
): Placed | null {
  const { point, legs, around, others } = placing;
  const clearOf = clearances(around);
  const ALL = 31;
  let best: { p: Placed; score: number } | null = null;
  let nearest: number | null = null;
  for (const { c, d } of tries) {
    const placed = at(c);
    // What it is drawn as, which the clearances read.
    const p = { ...placed, reach: placed.most };
    if (!clearOf.pegs(p) || !must(p)) continue;
    if (d > 0 && !faithful(point, c, legs, others, around.pegs)) continue;
    nearest ??= d;
    const score = scoreOf(placing, clearOf, p, d <= nearest + HOLE_SHIFT);
    if (best === null || score > best.score) best = { p: placed, score };
    if (score === ALL) break;
  }
  return best?.p ?? null;
}

/** The lengths a single hook's twist is tried at, as fractions of its own,
 * down to the shortest {@link halfOf} draws. */
const SHORTER = [1, 1 / 2];

/** The second strand of a twist turned to run the other way, as its rope
 * does: a segment's top is the point it leaves's, so each moves one on. */
function reverseSecond(
  pts: [Point[], Point[]],
  tops: [(boolean | null)[], (boolean | null)[]],
): void {
  pts[1].reverse();
  tops[1] = [...tops[1].slice(0, -1).reverse(), null];
}

/** What the ropes `a` and `b` drawn through a twist of `a`'s contacts
 * `from` to `to` and `b`'s `bFrom` to `bTo` must cross as their taut shapes
 * do: every other rope, and each one's own stretches past its legs, which a
 * twist moved too far would bring the rope across. */
function othersOf(
  shapes: Shapes,
  [a, from, to]: readonly [number, number, number],
  [b, bFrom, bTo]: readonly [number, number, number],
): (readonly Point[])[] {
  const [sa, sb] = [shapes[a] as readonly Point[], shapes[b] as readonly Point[]];
  return [
    ...shapes.filter((s, r): s is readonly Point[] => s !== null && r !== a && r !== b),
    sa.slice(0, from + 1),
    sa.slice(to + 2),
    sb.slice(0, bFrom + 1),
    sb.slice(bTo + 2),
  ];
}

/** How far a twist is drawn either way of its center: a coil, which has
 * room by the rules, as {@link coilHalf} says; a single hook, which may not,
 * its reach or less. */
function halfOf(
  placed: Placed,
  k: number,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  around: Around,
): number {
  if (k > 1) return coilHalf(placed, legs, around);
  const { center, reach, most } = placed;
  return Math.min(most, Math.max(roomAt(center, legs), reach / 2));
}

/** How far a coil is drawn either way of its center: the length the rules
 * give it, or longer, up to {@link CROSSING_GAP} a crossing, where that still
 * keeps clear of its neighbors, the pegs and the twists placed before it. A
 * coil's turns come two crossings each, too close at the rules' length to
 * tell apart once it has three. */
function coilHalf(
  placed: Placed,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  around: Around,
): number {
  const clearOf = clearances(around);
  const room = roomAt(placed.center, legs);
  for (let h = (placed.m * CROSSING_GAP) / 2; h > placed.reach; h -= LENGTH_STEP) {
    const longer = { ...placed, reach: h };
    if (h <= room && clearOf.pegs(longer) && clearOf.twists(longer)) return h;
  }
  return placed.reach;
}

/** A twist's middle line, `half` either way of `center` along `axis`. */
const stretchOf = (center: Point, axis: Point, half: number) =>
  [sub(center, scale(axis, half)), add(center, scale(axis, half))] as const;

/** The twist of rope `a`'s run `from` to `to` on rope `b`. */
function twistOf(
  board: HookedBoard,
  shapes: Shapes,
  a: number,
  b: number,
  [from, to]: readonly [number, number],
  around: Around,
): Twist | null {
  const [ra, rb, sa, sb] = [board.ropes[a], board.ropes[b], shapes[a], shapes[b]];
  if (ra === null || rb === null || sa === null || sb === null) return null;
  const held = heldOn(ra, rb, from, to);
  if (held === null) return null;
  const { bFrom, bTo, bForward } = held;
  const k = to - from + 1;
  const legs: [[Leg, Leg], [Leg, Leg]] = [legsOf(sa, from, to), legsOf(sb, bFrom, bTo)];
  const others = othersOf(shapes, [a, from, to], [b, bFrom, bTo]);
  const { placed, clear } = placeOf(sa[from + 1], legs, bForward, k, around, others);
  const { center, axis, sIn, m, reach } = placed;
  const half = halfOf(placed, k, legs, around);
  const enterOver = ra.hooks[from].overLeg === 0;
  const stretch = stretchOf(center, axis, half);
  const { pts, tops } = strandsOf(
    ...stretch,
    m,
    sIn,
    (i) => (i % 2 === 0) === enterOver,
  );
  if (!bForward) reverseSecond(pts, tops);
  return {
    ropes: [a, b],
    point: sa[from + 1],
    center,
    clear,
    reach,
    half,
    stretch,
    crossings: m,
    contacts: k,
    spans: [
      [from, to],
      [bFrom, bTo],
    ],
    strands: pts,
    tops,
    legs,
  };
}

/** Every twist on the board, each pair's run of contacts at one point once,
 * from its lower rope. */
export function twistsOf(board: HookedBoard, shapes: Shapes): Twist[] {
  const out: Twist[] = [];
  const around = socketsOf(board);
  board.ropes.forEach((_, a) => {
    for (const { other, from, to } of runsOf(board, shapes, a)) {
      if (other < a) continue;
      const twist = twistOf(board, shapes, a, other, [from, to], around);
      if (twist === null) continue;
      out.push(twist);
      around.twists.push(twist.stretch);
    }
  });
  return out;
}

/** Each rope drawn: from its first socket through its twists, in order, to
 * its second, each segment with what lies over at a twist's crossings. */
export function twistedStrands(
  board: HookedBoard,
  shapes: Shapes,
  twists: readonly Twist[] = twistsOf(board, shapes),
): (TwistedStrand | null)[] {
  return board.ropes.map((rope, r) => {
    const shape = shapes[r];
    if (rope === null || shape === null) return null;
    const mine = twists
      .flatMap((t) =>
        t.ropes.flatMap((x, side) =>
          x === r ? [{ t, side, from: t.spans[side][0] }] : [],
        ),
      )
      .sort((p, q) => p.from - q.from);
    const at: Point[] = [shape[0]];
    const over: TwistedStrand["over"][number][] = [];
    for (const { t, side } of mine) {
      over.push(null);
      const other = t.ropes[1 - side];
      for (const [i, p] of t.strands[side].entries()) {
        at.push(p);
        const top = t.tops[side][i];
        over.push(top === null ? null : { rope: other, over: top });
      }
      over.pop();
    }
    over.push(null);
    at.push(shape[shape.length - 1]);
    return roundPegs(board, shapes, r, { at, over });
  });
}

/** How far a strand keeps from another rope's peg, going round it on the
 * side that rope leaves by, which it crosses there: far enough that a stretch
 * of that rope shows between its peg and the crossing, where at
 * {@link ROUND_PEG} the crossing hid where it starts. */
const ROUND_CROSSING = ROUND_PEG + 0.15;

/** The arc of points round `peg` at `radius` from `from` to `to`, the way
 * that passes `side`. An end nearer the peg than `radius`, a strand leaving a
 * twist there, is spiraled out from over the arc's first half, or in to over
 * its second: a jump straight out to the arc read as a notch in the rope. */
function arcRound(
  peg: Point,
  from: Point,
  to: Point,
  side: Point,
  radius: number,
): Point[] {
  const angle = (p: Point) => Math.atan2(p.y - peg.y, p.x - peg.x);
  const [t0, t1, ts] = [angle(from), angle(to), angle(add(peg, side))];
  const turn = (x: number) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  // Counterclockwise from t0 to t1, or the other way, whichever passes ts.
  const ccw = turn(ts - t0) <= turn(t1 - t0);
  const sweep = ccw ? turn(t1 - t0) : -turn(t0 - t1);
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 10)));
  const [r0, r1] = [from, to].map((p) => Math.min(radius, dist(p, peg)));
  return Array.from({ length: n - 1 }, (_, i) => {
    const f = (i + 1) / n;
    const t = t0 + sweep * f;
    const r =
      radius -
      (radius - r0) * Math.max(0, 1 - 2 * f) -
      (radius - r1) * Math.max(0, 2 * f - 1);
    return add(peg, { x: r * Math.cos(t), y: r * Math.sin(t) });
  });
}

/** Another rope's peg: the rope, which end, and where. */
interface PegOf {
  readonly q: number;
  readonly e: 0 | 1;
  readonly at: Point;
}

/** The side of a peg a strand from `y` along `u` goes round, passing it
 * `off` from its center: that side, or through the center, the side the
 * peg's rope leaves by, or the other where the strand's rope is `caught` on
 * it. */
function sideOf(
  { q, e, at: peg }: PegOf,
  off: Point,
  u: Point,
  shapes: Shapes,
  caught: boolean,
): Point {
  const side = unit(off);
  if (side !== null && len(off) >= 1e-6) return side;
  const line = shapes[q] as readonly Point[];
  const next = e === 0 ? line[1] : line[line.length - 2];
  const normal = { x: -u.y, y: u.x };
  const leaves = unit(sub(next, peg)) ?? normal;
  const toward = normal.x * leaves.x + normal.y * leaves.y >= 0 ? 1 : -1;
  return scale(normal, caught ? -toward : toward);
}

/** Whether a strand going round `peg` on `side` crosses the peg's rope
 * there: the rope leaves its peg on that side. */
function crossesBeside({ q, e, at: peg }: PegOf, side: Point, shapes: Shapes): boolean {
  const line = shapes[q] as readonly Point[];
  const leaves = unit(sub(e === 0 ? line[1] : line[line.length - 2], peg));
  return leaves !== null && leaves.x * side.x + leaves.y * side.y > 0;
}

/** The points the segment `y z` of a strand takes round the pegs it would
 * run across, in order along it. A peg within {@link ROUND_PEG} of an end of
 * the segment is left: the strand starts or ends at its side, and the painter's
 * order shows it. */
function detoursOf(
  y: Point,
  z: Point,
  pegs: readonly PegOf[],
  shapes: Shapes,
  caught: ReadonlySet<number>,
): Point[] {
  const u = unit(sub(z, y));
  if (u === null) return [];
  const span = dist(y, z);
  const found: { t: number; at: Point; side: Point; radius: number }[] = [];
  for (const peg of pegs) {
    const t = (peg.at.x - y.x) * u.x + (peg.at.y - y.y) * u.y;
    const off = sub(add(y, scale(u, t)), peg.at);
    if (len(off) >= ROUND_PEG || t <= 0 || t >= span) continue;
    if (dist(y, peg.at) < ROUND_PEG || dist(z, peg.at) < ROUND_PEG) continue;
    const side = sideOf(peg, off, u, shapes, caught.has(peg.q));
    const radius = crossesBeside(peg, side, shapes) ? ROUND_CROSSING : ROUND_PEG;
    found.push({ t, at: peg.at, side, radius });
  }
  found.sort((p, q) => p.t - q.t);
  const out: Point[] = [];
  found.forEach(({ t, at, side, radius }, i) => {
    // The strand leaves its line a lead before the peg and comes back to it
    // a lead after, along tangents: it bends past the peg, where an arc from
    // the line itself wrapped half round a peg on its line, as if held by it.
    const lead = LEAD * radius;
    const back = Math.min(lead, i > 0 ? (t - found[i - 1].t) / 2 : t);
    const ahead = Math.min(
      lead,
      i + 1 < found.length ? (found[i + 1].t - t) / 2 : span - t,
    );
    const p = back >= t ? y : add(y, scale(u, t - back));
    const q = ahead >= span - t ? z : add(y, scale(u, t + ahead));
    const [tin, tout] = [
      tangentAt(p, at, radius, side),
      tangentAt(q, at, radius, side),
    ];
    for (const x of [p, tin, ...arcRound(at, tin, tout, side, radius), tout, q]) {
      const last = out[out.length - 1] ?? y;
      if (x !== z && dist(x, last) > 1e-9) out.push(x);
    }
  });
  return out;
}

/** How far before and after a peg a strand going round it leaves its line,
 * in the radius it goes round at. */
const LEAD = 2;

/** Where a strand from `p`, on or outside the circle of `radius` round
 * `peg`, meets it on `side` along a tangent. */
function tangentAt(p: Point, peg: Point, radius: number, side: Point): Point {
  const away = sub(p, peg);
  const d = len(away);
  if (d <= radius) return p;
  const a = Math.atan2(away.y, away.x);
  const turn = Math.acos(radius / d);
  const [t1, t2] = [a + turn, a - turn].map((b) =>
    add(peg, { x: radius * Math.cos(b), y: radius * Math.sin(b) }),
  );
  const toward = (x: Point) => (x.x - peg.x) * side.x + (x.y - peg.y) * side.y;
  return toward(t1) >= toward(t2) ? t1 : t2;
}

/** Rope `r`'s strand taken round every other rope's peg it would run across,
 * on the side it passes the peg: so it shows on the board which way it
 * crosses the peg's rope there, over or under, where a peg painted over it or
 * under it would hide that. A strand that runs through a peg's very center
 * goes round on the side the peg's rope leaves by, crossing it as the taut
 * shapes count it to, or the other side where the two are hooked together and
 * cross only in their twists. */
function roundPegs(
  board: HookedBoard,
  shapes: Shapes,
  r: number,
  strand: TwistedStrand,
): TwistedStrand {
  const pegs = board.ropes.flatMap((rope, q) =>
    rope === null || q === r
      ? []
      : rope.ends.map((s, e) => ({ q, e: e as 0 | 1, at: board.sockets[s] })),
  );
  const caught = new Set((board.ropes[r]?.hooks ?? []).map((h) => h.rope));
  const at: Point[] = [strand.at[0]];
  const over: TwistedStrand["over"][number][] = [];
  for (let i = 0; i + 1 < strand.at.length; i++) {
    const z = strand.at[i + 1];
    for (const p of [...detoursOf(strand.at[i], z, pegs, shapes, caught), z]) {
      at.push(p);
      over.push(strand.over[i]);
    }
  }
  return { at, over };
}

/** Whether `t` has room along both its ropes, where it is a coil: from
 * its center to each neighbor, its reach and the neighbor's (a peg's radius,
 * or the other twist's reach) fit. */
function roomy(t: Twist, twists: readonly Twist[]): boolean {
  if (t.contacts < 2) return true;
  if (!t.clear) return false;
  for (const legs of t.legs)
    for (const leg of legs) {
      const next = leg.socket
        ? null
        : (twists.find((u) => u !== t && dist(u.point, leg.at) < AT_ONE) ?? null);
      const [at, reach] =
        next === null
          ? [leg.at, leg.socket ? PEG_RADIUS : 0]
          : [next.center, next.reach];
      if (dist(at, t.center) + 1e-6 < t.reach + reach) return false;
    }
  return true;
}

/** Whether every coil on the board has room ({@link roomy}). */
export function allRoomy(board: HookedBoard, shapes: Shapes): boolean {
  return twistsOf(board, shapes).every((t, _, twists) => roomy(t, twists));
}

/** Where two drawn ropes cross, every pair, each crossing once. */
function crossingPoints(strands: readonly (TwistedStrand | null)[]): Point[] {
  const out: Point[] = [];
  for (let p = 0; p < strands.length; p++)
    for (let q = p + 1; q < strands.length; q++) {
      const [s, t] = [strands[p]?.at, strands[q]?.at];
      if (s === undefined || t === undefined) continue;
      for (let i = 0; i + 1 < s.length; i++)
        for (let j = 0; j + 1 < t.length; j++) {
          const d = crossOf(sub(s[i + 1], s[i]), sub(t[j + 1], t[j]));
          if (Math.abs(d) < 1e-12) continue;
          const u = crossOf(sub(t[j], s[i]), sub(t[j + 1], t[j])) / d;
          const v = crossOf(sub(t[j], s[i]), sub(s[i + 1], s[i])) / d;
          if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
          out.push(add(s[i], scale(sub(s[i + 1], s[i]), u)));
        }
    }
  return out;
}

/** Whether a drawn rope runs over another rope's peg, where neither going
 * round it nor moving a twist off it found room: the peg hides which of the
 * two ropes lies on top. */
export function ropeOverPeg(board: HookedBoard, shapes: Shapes): boolean {
  return twistedStrands(board, shapes).some((strand, r) => {
    if (strand === null) return false;
    return board.ropes.some(
      (rope, q) =>
        q !== r &&
        rope !== null &&
        rope.ends.some((s) =>
          strand.at.some(
            (p, i) =>
              i > 0 &&
              segmentDistance(board.sockets[s], strand.at[i - 1], p) <
                PEG_RADIUS + ROPE_HALF,
          ),
        ),
    );
  });
}

/** Whether some rope is caught on two ropes at one point of the taut
 * shapes: their twists are drawn apart along its legs, so the rope folds
 * back between them, and their crossings pile up round the point. */
export function caughtOnTwoAtOnce(board: HookedBoard, shapes: Shapes): boolean {
  return board.ropes.some((_, a) => {
    const runs = runsOf(board, shapes, a);
    const shape = shapes[a];
    return (
      shape !== null &&
      runs.some(
        (run, i) =>
          i > 0 &&
          run.other !== runs[i - 1].other &&
          dist(shape[run.from + 1], shape[runs[i - 1].to + 1]) < AT_ONE,
      )
    );
  });
}

/** How near crossings lie to be at one spot, in holes: about one and a half
 * ropes' width, under a twist's crossings' spacing, so that its own are
 * never at one. */
const ONE_SPOT = 0.15;

/** The most crossings of the drawn ropes within {@link ONE_SPOT} of one of
 * them. */
export function mostCrossingsAtOneSpot(board: HookedBoard, shapes: Shapes): number {
  const radius = ONE_SPOT;
  const points = crossingPoints(twistedStrands(board, shapes));
  let most = 0;
  for (const p of points)
    most = Math.max(most, points.filter((q) => dist(p, q) <= radius).length);
  return most;
}
