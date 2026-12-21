/**
 * How a board of hooked ropes (`hooked-ropes.ts`) shows its contacts: each
 * pair's contacts at one point, a hook or a coil, as a twist, the two ropes
 * crossing each other along a short stretch, over and under in turn
 * (`openspec/changes/add-knots/design.md` § "The taut drawing"). A pair
 * caught `k` times crosses `k + 1` times there, a crossing each side of each
 * contact; where its legs leave on the sides that make that count odd when it
 * should be even, or even when it should be odd, it crosses once more, the
 * last crossing's way again.
 *
 * The taut shapes put a coil's contacts at one point, so the twist's length is
 * the drawing's, in units of the hole spacing, and the rules the rope board
 * reads of it (room for one more turn, crossings crowded at one spot) are
 * read here, so that a refusal and the picture agree. Room binds a coil, a
 * pair caught twice or more at one point: a single hook is always made, and
 * where it has no room, drawn with its crossings closer.
 */

import type { Point } from "../contract/types.ts";
import type { HookedBoard, Rope, Shapes } from "./hooked-ropes.ts";

/** How far apart a twist's crossings are along it. */
export const CROSSING_GAP = 0.3;

/** How far either rope of a twist swings from its middle line. */
const SWAY = 0.12;

/** A peg's radius, which a twist pulled onto it is drawn clear of. */
export const PEG_RADIUS = 0.22;

/** How far from its peg a twist pulled onto it is drawn, past its reach:
 * the peg, the strands' sway and a rope's half width. */
const PEG_CLEAR = PEG_RADIUS + SWAY + 0.06;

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
  /** The point it is drawn round: its contacts', or clear of a peg. */
  readonly center: Point;
  /** How far its crossings reach either way of its center. */
  readonly reach: number;
  /** How far it is drawn either way of its center: its reach, or less
   * where a single hook has no room. */
  readonly half: number;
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

/** How far a twist of `m` crossings reaches either way of its center. */
const reachOf = (m: number): number => (m * CROSSING_GAP) / 2;

/** Where a twist of `k` contacts at `point` is drawn: there, or where it is
 * pulled onto a peg of its pair (`pegs`, each rope's), up the leg of the
 * peg's rope that leaves the point, or else any leg that does, clear of the
 * peg by the most it reaches. Another contact on that point may stand
 * between the twist and the peg along the rope. */
function centerOf(
  point: Point,
  legs: readonly (readonly [Leg, Leg])[],
  k: number,
  pegs: readonly (readonly Point[])[],
): Point {
  const owner = pegs.findIndex((own) => own.some((q) => dist(q, point) < AT_ONE));
  if (owner < 0) return point;
  for (const leg of [...legs[owner], ...legs.flat()]) {
    const away = dist(leg.at, point) < AT_ONE ? null : unit(sub(leg.at, point));
    if (away !== null) return add(point, scale(away, reachOf(k + 2) + PEG_CLEAR));
  }
  return point;
}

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
  const axis = unit(sub(add(e1, e2), add(d1, d2))) ?? { x: -d1.y, y: d1.x };
  return {
    axis,
    sIn: crossOf(axis, d1) >= 0 ? 1 : -1,
    sOut: crossOf(axis, e1) >= 0 ? 1 : -1,
  };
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

/** The second strand of a twist turned to run the other way, as its rope
 * does: a segment's top is the point it leaves's, so each moves one on. */
function reverseSecond(
  pts: [Point[], Point[]],
  tops: [(boolean | null)[], (boolean | null)[]],
): void {
  pts[1].reverse();
  tops[1] = [...tops[1].slice(0, -1).reverse(), null];
}

/** The twist of rope `a`'s run `from` to `to` on rope `b`. */
function twistOf(
  board: HookedBoard,
  shapes: Shapes,
  a: number,
  b: number,
  [from, to]: readonly [number, number],
): Twist | null {
  const [ra, rb, sa, sb] = [board.ropes[a], board.ropes[b], shapes[a], shapes[b]];
  if (ra === null || rb === null || sa === null || sb === null) return null;
  const held = heldOn(ra, rb, from, to);
  if (held === null) return null;
  const { bFrom, bTo, bForward } = held;
  const k = to - from + 1;
  const legs: [[Leg, Leg], [Leg, Leg]] = [legsOf(sa, from, to), legsOf(sb, bFrom, bTo)];
  const pegsOf = (r: Rope) => r.ends.map((e) => board.sockets[e]);
  const center = centerOf(sa[from + 1], legs, k, [pegsOf(ra), pegsOf(rb)]);
  const { axis, sIn, sOut } = axisOf(center, legs, bForward);
  // A strand ends on the side it started where the crossings are even.
  const m = sIn * (k % 2 === 0 ? -1 : 1) === sOut ? k + 1 : k + 2;
  const reach = reachOf(m);
  // A coil has room by the rules; a single hook may not.
  const half =
    k > 1 ? reach : Math.min(reach, Math.max(roomAt(center, legs), reach / 3));
  const enterOver = ra.hooks[from].overLeg === 0;
  const { pts, tops } = strandsOf(
    sub(center, scale(axis, half)),
    add(center, scale(axis, half)),
    m,
    sIn,
    (i) => (Math.min(i, k) % 2 === 0) === enterOver,
  );
  if (!bForward) reverseSecond(pts, tops);
  return {
    ropes: [a, b],
    point: sa[from + 1],
    center,
    reach,
    half,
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
  board.ropes.forEach((_, a) => {
    for (const { other, from, to } of runsOf(board, shapes, a)) {
      if (other < a) continue;
      const twist = twistOf(board, shapes, a, other, [from, to]);
      if (twist !== null) out.push(twist);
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
    return { at, over };
  });
}

/** Whether `t` has room along both its ropes, where it is a coil: from
 * its center to each neighbor, its reach and the neighbor's (a peg's radius,
 * or the other twist's reach) fit. */
function roomy(t: Twist, twists: readonly Twist[]): boolean {
  if (t.contacts < 2) return true;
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
