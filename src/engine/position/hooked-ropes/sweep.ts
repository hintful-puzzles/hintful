/**
 * Moving a stretch of a rope across a board of ropes only as a real one
 * goes: the test and the change every pull (`pull.ts`) is made of.
 *
 * Every shape a rope takes comes of one step, a stretch taken across a
 * triangle: two sides of it straightened into the third, or one bent into
 * the other two. What lies in the triangle says whether a rope can go there.
 * A strand of a rope in it that the stretch lies over, it goes over whole,
 * and one it lies under, under. So the step is refused where
 *
 * - one strand has the stretch over it at one place and under it at another:
 *   the two are hooked;
 * - a strand the stretch lies under ends in the triangle: its peg holds the
 *   stretch, which can go over a rope's end and never beneath it;
 * - the stretch lies over one strand and under another that lies beneath the
 *   first: there is no way between them.
 *
 * Steps that pass are the moves by which one drawing of a knot becomes
 * another (Reidemeister, *Elementare Begründung der Knotentheorie*, 1927),
 * with ends that are fixed to the board, so what is left bent is held.
 */

import { between, distance, turn } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { crossedAt } from "./geometry.ts";

/** A rope as it is being worked on: its points, peg to peg, and a number for
 * each segment, its own on the board. */
export interface Line {
  pts: Point[];
  ids: number[];
}

/** Ropes being worked on: each rope's line, `null` for one taken out, and for
 * each two segments that cross, by {@link pairOf}, whether the one with the
 * lower number lies over. */
export interface Tangle {
  readonly lines: (Line | null)[];
  readonly over: Map<number, boolean>;
  /** The last hole, past which by half a hole no bend is put. */
  readonly last: Point;
  next: number;
  /** What `over` held before each change of a step being tried, to put back. */
  undo: [number, boolean | null][] | null;
}

const MANY = 1 << 24;

/** The key of two segments, in either order. */
export const pairOf = (p: number, q: number): number =>
  p < q ? p * MANY + q : q * MANY + p;

/** The two segments of a key of {@link pairOf}, the lower number first. */
export const segmentsOf = (pair: number): [number, number] => [
  Math.floor(pair / MANY),
  pair % MANY,
];

/** Whether segment `p` lies over segment `q`, which it crosses. */
const liesOver = ({ over }: Tangle, p: number, q: number): boolean =>
  over.get(pairOf(p, q)) === p < q;

export const setOver = (t: Tangle, p: number, q: number, over: boolean): void => {
  const pair = pairOf(p, q);
  t.undo?.push([pair, t.over.get(pair) ?? null]);
  t.over.set(pair, over === p < q);
};

export const forget = (t: Tangle, p: number, q: number): void => {
  const pair = pairOf(p, q);
  t.undo?.push([pair, t.over.get(pair) ?? null]);
  t.over.delete(pair);
};

/** Part of a segment of a strand that lies in the triangle. */
interface Part {
  /** The segment's place along the walk. */
  readonly i: number;
  readonly id: number;
  readonly p: Point;
  readonly q: Point;
  readonly from: number;
  readonly to: number;
}

/** A strand of a rope in the triangle, from side to side or to its end. */
interface Strand {
  readonly rope: number;
  readonly parts: Part[];
  /** Where it crosses the triangle's sides: which, and with which segment. */
  readonly met: { readonly side: number; readonly id: number }[];
  pegged: boolean;
}

/** The triangle a step takes a stretch of rope across, with what the
 * stretch lies along before and after. */
interface Step {
  readonly rope: number;
  /** The first of the segments the step takes away. */
  readonly at: number;
  readonly corners: readonly [Point, Point, Point];
  /** Whether it straightens the two sides that meet at the middle corner, or
   * bends the third into them. */
  readonly straightens: boolean;
}

/** The triangle's sides by number, each its two corners: the two that meet at
 * the middle corner, and the third. */
const SIDES = [
  [0, 1],
  [1, 2],
  [0, 2],
] as const;

/** The rows and columns of the board a triangle spans. */
interface Span {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const spanOf = ([a, b, c]: Step["corners"]): Span => ({
  left: Math.min(a.x, b.x, c.x),
  right: Math.max(a.x, b.x, c.x),
  top: Math.min(a.y, b.y, c.y),
  bottom: Math.max(a.y, b.y, c.y),
});

/** Whether the segment `p q` lies all to one side of a triangle, by the
 * board's rows and columns. Most of a board does, so this is what a step's
 * cost comes of. */
const beside = (p: Point, q: Point, { left, right, top, bottom }: Span): boolean =>
  (p.x < left && q.x < left) ||
  (p.x > right && q.x > right) ||
  (p.y < top && q.y < top) ||
  (p.y > bottom && q.y > bottom);

/** Whether the walk along `pts` starts in the triangle: from a peg within it
 * (`corner` -1), or from that corner of it, on its way in. */
function startsWithin(
  pts: readonly Point[],
  corners: Step["corners"],
  corner: number,
): boolean {
  const way = turn(...corners) > 0;
  const left = (p: Point, q: Point, v: Point) => turn(p, q, v) > 0 === way;
  const [o, p, q] = [0, 1, 2].map((i) => corners[(Math.max(0, corner) + i) % 3]);
  if (corner === -1)
    return left(o, p, pts[0]) && left(p, q, pts[0]) && left(q, o, pts[0]);
  return pts.length > 1 && left(o, p, pts[1]) && left(q, o, pts[1]);
}

/** Where a segment crosses the triangle's sides: which, and how far along. */
interface SideMet {
  readonly side: number;
  readonly t: number;
}

const NONE_MET: readonly SideMet[] = [];

/** Where the segment `p q` crosses the triangle's sides, in order along it.
 * One that starts at `corner` (-1 for none) crosses only the side across. */
function sidesCrossed(
  p: Point,
  q: Point,
  corners: Step["corners"],
  corner: number,
): readonly SideMet[] {
  // With the corners all to one side of its way, it crosses none.
  const left = turn(p, q, corners[0]) > 0;
  if (left === turn(p, q, corners[1]) > 0 && left === turn(p, q, corners[2]) > 0)
    return NONE_MET;
  const met: SideMet[] = [];
  for (let side = 0; side < SIDES.length; side++) {
    const [x, y] = SIDES[side];
    if (x === corner || y === corner) continue;
    const t = crossedAt(p, q, corners[x], corners[y]);
    if (t !== null) met.push({ side, t });
  }
  return met.length < 2 ? met : met.sort((x, y) => x.t - y.t);
}

/** The strands of the walk along `pts` in the triangle. `corner` is the
 * corner it starts at, a rope running on from the stretch itself, or -1
 * where it starts at a peg, as it ends. */
function strandsAlong(
  rope: number,
  pts: readonly Point[],
  ids: readonly number[],
  corners: Step["corners"],
  span: Span,
  corner: number,
): Strand[] {
  const out: Strand[] = [];
  const opened = (pegged: boolean): Strand => {
    const strand = { rope, parts: [], met: [], pegged };
    out.push(strand);
    return strand;
  };
  const outside = corner === -1 && beside(pts[0], pts[0], span);
  let open =
    !outside && startsWithin(pts, corners, corner) ? opened(corner === -1) : null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [p, q] = [pts[i], pts[i + 1]];
    if (open === null && beside(p, q, span)) continue;
    const id = ids[i];
    let from = 0;
    for (const { side, t } of sidesCrossed(p, q, corners, i === 0 ? corner : -1)) {
      const strand: Strand = open ?? opened(false);
      strand.met.push({ side, id });
      if (open === null) from = t;
      else strand.parts.push({ i, id, p, q, from, to: t });
      open = open === null ? strand : null;
    }
    open?.parts.push({ i, id, p, q, from, to: 1 });
  }
  if (open !== null) open.pegged = true;
  return out;
}

/** Every strand in `step`'s triangle but the stretch itself. */
function strandsIn(
  { lines }: Tangle,
  { rope, at, corners, straightens }: Step,
): Strand[] {
  const out: Strand[] = [];
  const span = spanOf(corners);
  for (const [r, line] of lines.entries()) {
    if (line === null) continue;
    const { pts, ids } = line;
    if (r !== rope) {
      out.push(...strandsAlong(r, pts, ids, corners, span, -1));
      continue;
    }
    const after = at + (straightens ? 2 : 1);
    out.push(
      ...strandsAlong(
        r,
        pts.slice(0, at + 1).reverse(),
        ids.slice(0, at).reverse(),
        corners,
        span,
        0,
      ),
      ...strandsAlong(r, pts.slice(after), ids.slice(after), corners, span, 2),
    );
  }
  return out;
}

/** Whether strand `x` lies over strand `y` somewhere in the triangle. */
function overWithin(t: Tangle, x: Strand, y: Strand): boolean {
  return x.parts.some((p) =>
    y.parts.some((q) => {
      if (p.id === q.id || !t.over.has(pairOf(p.id, q.id))) return false;
      const [s, u] = [crossedAt(p.p, p.q, q.p, q.q), crossedAt(q.p, q.q, p.p, p.q)];
      if (s === null || u === null || s < p.from || s > p.to) return false;
      return u >= q.from && u <= q.to && liesOver(t, p.id, q.id);
    }),
  );
}

/** What keeps a stretch from a step: the ropes that hold it, and where the
 * one does that holds it alone: at its peg, or where the two are hooked, at
 * its bend of that index, or if it runs straight there, between the ends of
 * that segment, at a point of it. */
export interface Held {
  readonly by: readonly number[];
  readonly at:
    | { readonly peg: Point }
    | { readonly bend: number }
    | { readonly segment: number; readonly point: Point }
    | null;
}

/** Where `strand`, of another rope, holds a stretch hooked on it. */
function hookedAt({ parts }: Strand): Held["at"] {
  const mid = parts[Math.floor(parts.length / 2)];
  if (parts.length > 1) return { bend: mid.i };
  return { segment: mid.i, point: between(mid.p, mid.q, (mid.from + mid.to) / 2) };
}

/** Where a strand that ends in the triangle has its peg. */
function pegOf({ parts }: Strand): Point {
  const [first, last] = [parts[0], parts[parts.length - 1]];
  return first.from === 0 && first.i === 0 && last.to !== 1 ? first.p : last.q;
}

/** A strand in the triangle, and whether the stretch goes over it. */
interface Passed {
  readonly strand: Strand;
  readonly above: boolean;
}

/** Whether the stretch lies over `strand` where it meets it before `step`,
 * `null` where it does not, or what holds it: a hook, where it lies over at
 * one place and under at another, or the peg of a rope it lies under. */
function liesBefore(t: Tangle, step: Step, strand: Strand): boolean | null | Held {
  const line = need(t.lines[step.rope], "the line of a rope");
  const orders = strand.met
    .filter(({ side }) => (side === 2) !== step.straightens)
    .map(({ side, id }) => liesOver(t, line.ids[step.at + (side === 1 ? 1 : 0)], id));
  if (orders.length === 0) return null;
  const [above] = orders;
  if (orders.includes(!above))
    return {
      by: [strand.rope],
      at: strand.rope === step.rope ? null : hookedAt(strand),
    };
  if (!above && strand.pegged) return { by: [strand.rope], at: { peg: pegOf(strand) } };
  return above;
}

/** A strand of `known` that leaves no way past it over `strand`, or under it:
 * one passed the other way that lies the wrong side of it. */
const inTheWay = (
  t: Tangle,
  known: readonly Passed[],
  strand: Strand,
  above: boolean,
): Passed | null =>
  known.find(
    (k) =>
      k.above !== above &&
      (above ? overWithin(t, strand, k.strand) : overWithin(t, k.strand, strand)),
  ) ?? null;

/** Each strand in the triangle with whether the stretch goes over it, or
 * what holds the stretch from the step. */
function passing(t: Tangle, step: Step): Passed[] | Held {
  const known: Passed[] = [];
  const open: Strand[] = [];
  for (const strand of strandsIn(t, step)) {
    const above = liesBefore(t, step, strand);
    if (above === null) open.push(strand);
    else if (typeof above === "boolean") known.push({ strand, above });
    else return above;
  }
  const between = (strand: Strand, other: Passed): Held => ({
    by: [strand.rope, other.strand.rope],
    at: null,
  });
  for (const { strand, above } of known) {
    const other = above ? inTheWay(t, known, strand, true) : null;
    if (other !== null) return between(strand, other);
  }
  // The stretch meets the rest only now, and may go either way past each but
  // over a peg.
  for (const strand of open) {
    const other = inTheWay(t, known, strand, true);
    if (other !== null && (strand.pegged || inTheWay(t, known, strand, false) !== null))
      return between(strand, other);
    known.push({ strand, above: other === null });
  }
  return known;
}

/** Takes `step`, and gives what holds the stretch from it, or `null` where it
 * is taken (or, `tried`, could be). */
function take(t: Tangle, step: Step, tried = false): Held | null {
  const past = passing(t, step);
  if (!Array.isArray(past)) return past;
  if (tried) return null;
  const { pts, ids } = need(t.lines[step.rope], "the line of a rope");
  const [gone, made] = step.straightens ? [2, 1] : [1, 2];
  const fresh = Array.from({ length: made }, () => t.next++);
  const old = ids.slice(step.at, step.at + gone);
  for (const { strand } of past)
    for (const { side, id } of strand.met)
      if ((side === 2) !== step.straightens) forget(t, old[side === 1 ? 1 : 0], id);
  for (const { strand, above } of past)
    for (const { side, id } of strand.met)
      if ((side === 2) === step.straightens)
        setOver(t, fresh[side === 1 ? 1 : 0], id, above);
  ids.splice(step.at, gone, ...fresh);
  if (step.straightens) pts.splice(step.at + 1, 1);
  else pts.splice(step.at + 1, 0, step.corners[1]);
  return null;
}

/** Straightens rope `rope` at its bend `at` (its point of that index), or
 * says what holds it there. */
export function straighten(
  t: Tangle,
  rope: number,
  at: number,
  tried = false,
): Held | null {
  const { pts } = need(t.lines[rope], "the line of a rope");
  const corners = [pts[at - 1], pts[at], pts[at + 1]] as const;
  return take(t, { rope, at: at - 1, corners, straightens: true }, tried);
}

/** How near a bend may be put to another point of its rope: on it, the two
 * would have no line between them. */
const APART = 0.03;

/** Whether `to` is no place for a bend among `pts`: on another of them than
 * `but`, or off the board. */
const noPlace = ({ last }: Tangle, pts: readonly Point[], to: Point, but: number) =>
  Math.min(to.x, to.y, last.x - to.x, last.y - to.y) < -0.49 ||
  pts.some((p, i) => i !== but && distance(p, to) < APART);

/** Moves the bend `at` of rope `rope` to `to`, or says what holds it: itself
 * where it can have no bend there. */
export function shift(t: Tangle, rope: number, at: number, to: Point): Held | null {
  const line = need(t.lines[rope], "the line of a rope");
  if (noPlace(t, line.pts, to, at)) return { by: [rope], at: null };
  const was = { pts: [...line.pts], ids: [...line.ids] };
  const corners = [line.pts[at], to, line.pts[at + 1]] as const;
  t.undo = [];
  const held =
    take(t, { rope, at, corners, straightens: false }) ?? straighten(t, rope, at);
  if (held !== null) {
    line.pts = was.pts;
    line.ids = was.ids;
    for (const [pair, over] of t.undo.reverse())
      if (over === null) t.over.delete(pair);
      else t.over.set(pair, over);
  }
  t.undo = null;
  return held;
}

/** Puts a bend at `to`, a point of segment `segment` of rope `rope`. */
export function bend(t: Tangle, rope: number, segment: number, to: Point): boolean {
  const { pts } = need(t.lines[rope], "the line of a rope");
  if (noPlace(t, pts, to, -1)) return false;
  const corners = [pts[segment], to, pts[segment + 1]] as const;
  return take(t, { rope, at: segment, corners, straightens: false }) === null;
}
