/**
 * How a board of hooked ropes (`hooked-ropes.ts`) shows its knots: a pair's
 * contacts at one point, a hook or a coil, as a twist centered on that
 * point, the two ropes crossing each other along a short stretch, over and
 * under in turn. A pair caught `k` times crosses `2k` times there, each turn
 * a rope round the other once; where its legs leave on the sides that make
 * that count's parity wrong, as two ropes crossing straight through a hook
 * do, once more. So every count of turns has a count of crossings of its
 * own, and the crossings alternate.
 *
 * Everything else is drawn as the shapes have it: a twist is never moved off
 * its point, nor a rope bent round a peg it passes, so the board the player
 * reads is the one the rules read. What keeps a board legible is the deal,
 * which rejects a crowded one ({@link crowded}).
 */

import type { Point } from "../contract/types.ts";
import type { HookedBoard, Rope, Shapes } from "./hooked-ropes.ts";

/** How far apart a twist's crossings are drawn where there is room, and
 * where there is none: closer, they read as a lump. */
const CROSSING_GAP = 0.36;
const LEAST_GAP = 0.2;

/** How far either rope of a twist swings from its middle line. */
const SWAY = 0.17;

/** How far from a corner a rope starts to round it. */
const ROUND = 0.16;

/** A peg's radius. */
export const PEG_RADIUS = 0.22;

/** An empty hole's radius. */
export const HOLE_RADIUS = 1 / 6;

/** Half a rope's width with its edge. */
const ROPE_HALF = 0.06;

/** Two contacts closer than this are one knot's. */
const AT_ONE = 1e-6;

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
  /** The point of its contacts, the middle of its stretch. */
  readonly point: Point;
  /** Its middle line, from one end to the other. */
  readonly stretch: readonly [Point, Point];
  /** How many times the two ropes cross in it. */
  readonly crossings: number;
  /** How many contacts it holds. */
  readonly contacts: number;
  /** Where along each rope's contacts its own start. */
  readonly from: readonly [number, number];
  /** Whether every leg runs straight into the twist, well apart. */
  readonly open: boolean;
  /** Each rope's points along the twist, in its own direction, with whether
   * it lies over the other at each segment that leaves a point. */
  readonly strands: readonly [readonly Point[], readonly Point[]];
  readonly tops: readonly [readonly (boolean | null)[], readonly (boolean | null)[]];
}

/** A neighbor of a twist along a rope: where it is, and whether it is the
 * rope's socket. */
interface Leg {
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

/** How far the segments `a b` and `c d` come to each other. */
function segmentsApart(a: Point, b: Point, c: Point, d: Point): number {
  const splits = (p: Point, q: Point, x: Point, y: Point) =>
    crossOf(sub(q, p), sub(x, p)) > 0 !== crossOf(sub(q, p), sub(y, p)) > 0;
  if (splits(a, b, c, d) && splits(c, d, a, b)) return 0;
  return Math.min(
    segmentDistance(a, c, d),
    segmentDistance(b, c, d),
    segmentDistance(c, a, b),
    segmentDistance(d, a, b),
  );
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

/** How a twist lies: along `axis`, the first rope coming in on side `side`
 * (1 its left), crossing `m` times, `fit` the least angle by which a leg
 * runs clear into it, negative where one folds back. */
interface Lay {
  readonly axis: Point;
  readonly side: 1 | -1;
  readonly m: number;
  readonly fit: number;
}

/** How many ways round a twist's axis is tried. */
const TURNS = 48;

/** The widest a leg stands from the axis, running into a twist without
 * folding back over it. */
const WIDEST = (2 * Math.PI) / 3;

/** How much worse a leg's fit an even count of crossings may have than an
 * odd one, which is a crossing more to read. */
const EVEN = Math.PI / 6;

/** The fit a twist is plain to read from: less, and a leg runs so near the
 * other rope's, or the twist, that they hide each other. */
const CLEAR_FIT = Math.PI / 15;

/** How clear a leg along `leg` runs into a twist's end that faces `out`, on
 * its side `side`: how far inside the angle from `out` to {@link WIDEST}. */
function fitOf(leg: Point, out: Point, side: number): number {
  const angle = side * Math.atan2(crossOf(out, leg), out.x * leg.x + out.y * leg.y);
  return Math.min(angle, WIDEST - angle);
}

/** How a twist of `k` contacts lies at `center`, its legs running into it as
 * clear as they can, each rope on its own side of the middle line at either
 * end. Two crossings a contact leave a rope on the side it came in by, and
 * where the legs stand so that no such twist takes them, one more. */
function layOf(
  center: Point,
  legs: readonly [readonly [Leg, Leg], readonly [Leg, Leg]],
  bForward: boolean,
  k: number,
): Lay {
  const toward = (l: Leg) => unit(sub(l.at, center)) ?? { x: 1, y: 0 };
  const [aIn, aOut] = legs[0].map(toward);
  const [bIn, bOut] = (bForward ? legs[1] : [legs[1][1], legs[1][0]]).map(toward);
  let best: Lay | null = null;
  let most = -Infinity;
  for (let i = 0; i < TURNS; i++) {
    const t = (2 * Math.PI * i) / TURNS;
    const axis = { x: Math.cos(t), y: Math.sin(t) };
    const back = scale(axis, -1);
    for (const side of [1, -1] as const)
      for (const m of [2 * k, 2 * k + 1]) {
        const leaves = m % 2 === 0 ? side : -side;
        // Seen from its start, facing back, the axis's left is the right.
        const fit = Math.min(
          fitOf(aIn, back, -side),
          fitOf(bIn, back, side),
          fitOf(aOut, axis, leaves),
          fitOf(bOut, axis, -leaves),
        );
        const worth = fit + (m % 2 === 0 ? EVEN : 0);
        if (worth <= most + 1e-9) continue;
        most = worth;
        best = { axis, side, m, fit };
      }
  }
  return best as Lay;
}

/** The two strands of a twist laid as `lay` says round `center`, its
 * crossings `gap` apart, the first rope over at crossing `i` where `over(i)`
 * says: through each crossing and out to its own side between them, and into
 * and out of it straight along its legs, or where a leg would fold back, by
 * its own side of the end. With each point, whether the first rope lies over
 * on the way from it. */
function strandsOf(
  center: Point,
  { axis, side, m }: Lay,
  gap: number,
  legs: readonly [readonly [Point, Point], readonly [Point, Point]],
  over: (i: number) => boolean,
): { pts: [Point[], Point[]]; tops: [(boolean | null)[], (boolean | null)[]] } {
  const left = { x: -axis.y, y: axis.x };
  const at = (along: number, off: number) =>
    add(center, add(scale(axis, along), scale(left, off)));
  const start = (-(m - 1) * gap) / 2;
  const strand = (r: 0 | 1): { pts: Point[]; tops: (boolean | null)[] } => {
    const mine = r === 0 ? side : -side;
    const lies = (i: number) => (r === 0 ? over(i) : !over(i));
    const last = m % 2 === 0 ? mine : -mine;
    const end = (e: 0 | 1, x: Point, out: Point, s: number, off: Point) => {
      const way = unit(sub(legs[r][e], x)) ?? out;
      if (fitOf(way, out, s) <= 0) return off;
      // As far as the two ropes' bodies touch, long where they leave alike.
      const other = unit(sub(legs[1 - r][e], x)) ?? out;
      const apart = Math.max(Math.abs(crossOf(way, other)), 0.1);
      const reach = Math.max(gap / 2, (2 * ROPE_HALF) / apart);
      return add(x, scale(way, Math.min(reach, len(sub(legs[r][e], x)) / 2)));
    };
    const [x0, x1] = [at(start, 0), at(-start, 0)];
    const pts = [end(0, x0, scale(axis, -1), -mine, at(start - gap / 2, mine * SWAY))];
    const tops: (boolean | null)[] = [];
    for (let i = 0; i < m; i++) {
      pts.push(at(start + i * gap, 0));
      tops.push(lies(i), lies(i));
      const next = i % 2 === 0 ? -mine : mine;
      pts.push(
        i + 1 < m
          ? at(start + (i + 0.5) * gap, next * SWAY)
          : end(1, x1, axis, last, at(-start + gap / 2, last * SWAY)),
      );
    }
    tops.push(null);
    return { pts, tops };
  };
  const [a, b] = [strand(0), strand(1)];
  return { pts: [a.pts, b.pts], tops: [a.tops, b.tops] };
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
  const point = sa[from + 1];
  const legs: [[Leg, Leg], [Leg, Leg]] = [legsOf(sa, from, to), legsOf(sb, bFrom, bTo)];
  const lay = layOf(point, legs, bForward, k);
  const { axis, m } = lay;
  const gap = Math.max(
    LEAST_GAP,
    Math.min(CROSSING_GAP, (2 * roomAt(point, legs)) / m),
  );
  const half = scale(axis, (m * gap) / 2);
  const enterOver = ra.hooks[from].overLeg === 0;
  const ways = legs.map(([p, q]) => [p.at, q.at]) as [[Point, Point], [Point, Point]];
  if (!bForward) ways[1].reverse();
  const { pts, tops } = strandsOf(
    point,
    lay,
    gap,
    ways,
    (i) => (i % 2 === 0) === enterOver,
  );
  if (!bForward) reverseSecond(pts, tops);
  return {
    ropes: [a, b],
    point,
    stretch: [sub(point, half), add(point, half)],
    crossings: m,
    contacts: k,
    open: lay.fit > CLEAR_FIT,
    from: [from, bFrom],
    strands: pts,
    tops,
  };
}

/** Every twist on the board, each pair's run of contacts at one point once,
 * from its lower rope. */
export const twistsOf = (board: HookedBoard, shapes: Shapes): Twist[] =>
  board.ropes.flatMap((_, a) =>
    runsOf(board, shapes, a).flatMap(({ other, from, to }) => {
      const twist = other < a ? null : twistOf(board, shapes, a, other, [from, to]);
      return twist === null ? [] : [twist];
    }),
  );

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
          x === r ? [{ t, side, from: t.from[side] }] : [],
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
    return rounded({ at, over });
  });
}

/** `strand` with its corners rounded. */
function rounded({ at, over }: TwistedStrand): TwistedStrand {
  const pts: Point[] = [at[0]];
  const tops: TwistedStrand["over"][number][] = [];
  for (let i = 1; i + 1 < at.length; i++) {
    const [p, v, q] = [at[i - 1], at[i], at[i + 1]];
    const cut = Math.min(ROUND, dist(p, v) / 2, dist(q, v) / 2);
    const [a, b] = [p, q].map((x) => add(v, scale(unit(sub(x, v)) ?? sub(x, v), cut)));
    for (let f = 0; f <= 1; f += 1 / 8) {
      const x = add(
        add(scale(a, (1 - f) ** 2), scale(v, 2 * f * (1 - f))),
        scale(b, f ** 2),
      );
      // Two corners that share a short stretch meet in the middle of it.
      if (dist(x, pts[pts.length - 1]) < 1e-9) continue;
      pts.push(x);
      tops.push(f <= 0.5 ? over[i - 1] : over[i]);
    }
  }
  pts.push(at[at.length - 1]);
  tops.push(over[over.length - 1]);
  return { at: pts, over: tops };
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

/** How far a twist's middle line keeps from every other rope of a deal: its
 * strands' sway and a rope's width. */
const TWIST_CLEAR = SWAY + 2 * ROPE_HALF;

/** How near crossings lie to be at one spot, in holes: about one and a half
 * ropes' width, under a twist's crossings' spacing, so that its own are
 * never at one. */
const ONE_SPOT = 0.15;

/** The most crossings of the drawn ropes within {@link ONE_SPOT} of one of
 * them. */
function mostAtOneSpot(strands: readonly (TwistedStrand | null)[]): number {
  const points = crossingPoints(strands);
  return Math.max(
    0,
    ...points.map((p) => points.filter((q) => dist(p, q) <= ONE_SPOT).length),
  );
}

/** Whether a rope `near` something in some of its segments leaves it and
 * comes back: its own peg or twist it passes once. */
const returns = (near: readonly boolean[]): boolean =>
  near.slice(near.indexOf(true), near.lastIndexOf(true)).includes(false);

/** Why a board is hard to read, or `null`: a twist with a crossing more
 * than its turns make, or a leg folding back at it, a rope drawn
 * over a peg it does not end in,
 * a twist over any peg, or more than two crossings at one spot. Play may
 * come to such a board; a deal keeps none. */
export function crowded(board: HookedBoard, shapes: Shapes): string | null {
  const pegs = board.ropes.flatMap((r, a) =>
    (r?.ends ?? []).map((s) => ({ a, at: board.sockets[s] })),
  );
  const twists = twistsOf(board, shapes);
  if (twists.some((t) => !t.open || t.crossings > 2 * t.contacts))
    return "a twist its ropes do not run straight into";
  for (const { stretch } of twists)
    if (
      pegs.some(
        ({ at }) => segmentDistance(at, ...stretch) < PEG_RADIUS + SWAY + ROPE_HALF,
      )
    )
      return "a twist at a peg";
  // Another rope through a twist hides how its two ropes lie, as does
  // another twist beside it.
  const strands = twistedStrands(board, shapes, twists);
  const through = twists.some(({ stretch, ropes }) =>
    strands.some((strand, r) => {
      if (strand === null) return false;
      const near = strand.at.map(
        (p, i) => i > 0 && segmentsApart(strand.at[i - 1], p, ...stretch) < TWIST_CLEAR,
      );
      return ropes.includes(r) ? returns(near) : near.includes(true);
    }),
  );
  if (through) return "a rope through a twist";
  const over = strands.some((strand, r) =>
    pegs.some(({ a, at }) => {
      if (strand === null) return false;
      const near = strand.at.map(
        (p, i) =>
          i > 0 && segmentDistance(at, strand.at[i - 1], p) < PEG_RADIUS + ROPE_HALF,
      );
      return a === r ? returns(near) : near.includes(true);
    }),
  );
  if (over) return "a rope over a peg";
  return mostAtOneSpot(strands) > 2 ? "crossings piled up" : null;
}
