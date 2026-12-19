/**
 * The collection's arrow: one shape for every game that shows a direction
 * from one thing to another, so a player reads it alike everywhere (owner,
 * 2026-11-19, after finding Ascent's path direction unclear), and one rule
 * for where it starts and ends (owner, 2026-12-19: "make it an engine
 * responsibility to figure out how to make a line connect two sprites").
 *
 * - {@link Outline}: the edge of a sprite an arrow meets, which the art that
 *   draws the sprite declares beside it, so a change of the art moves its
 *   arrows with it.
 * - {@link connection} and {@link connect}: the arrow from the edge of one
 *   outline to the edge of another, a gap of the engine's from each, or
 *   nothing where the two overlap. A game that draws each square under its
 *   own clip draws the whole arrow from every square it crosses, each keeping
 *   its part, and asks {@link connection} which squares those are; draw it
 *   after any grid line there, which would cut it in two.
 * - {@link drawPathStart}: the ring round a path's first square, which a
 *   line's arrow alone does not tell from its last.
 *
 * All are sized by the tile, so they read alike at every board size.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point, Rect } from "../contract/types.ts";

/**
 * The edge of a sprite, as the art that draws it says: a disc (a number's, a
 * knot, a peg, or a point where `r` is 0), a box, or a line stroked `width`
 * wide through `points`, whose round ends are what an arrow meets beyond its
 * ends.
 */
export type Outline =
  | { readonly disc: { readonly at: Point; readonly r: number } }
  | { readonly rect: Rect }
  | { readonly stroke: { readonly points: readonly Point[]; readonly width: number } };

/** The outline of a sprite with no extent: the middle `at` of an empty
 * square. */
export const spot = (at: Point): Outline => ({ disc: { at, r: 0 } });

/** Where an arrow runs, from the end of its shaft to its head's tip. */
export interface Segment {
  readonly tail: Point;
  readonly tip: Point;
}

/**
 * A filled arrowhead, the one shape, with its tip at `tip`, pointing along
 * the unit vector `along`: `length` from its base to its tip, `width` across
 * its base.
 */
function drawArrowHead(
  dr: GameDrawing,
  tip: Point,
  along: Point,
  { length, width }: { length: number; width: number },
  color: number,
): void {
  const { x: ux, y: uy } = along;
  const base = { x: tip.x - ux * length, y: tip.y - uy * length };
  const half = width / 2;
  const side = (k: number): Point => ({
    x: Math.round(base.x - uy * k),
    y: Math.round(base.y + ux * k),
  });
  dr.drawPolygon(
    [{ x: Math.round(tip.x), y: Math.round(tip.y) }, side(half), side(-half)],
    color,
    color,
  );
}

/** How long an arrowhead is, base to tip, on tile `ts`. */
export const pathHeadLength = (ts: number): number => Math.max(5, Math.round(ts * 0.2));
/** How wide an arrowhead is across its base on tile `ts`. */
export const pathHeadWidth = (ts: number): number => Math.max(7, Math.round(ts * 0.3));

/** How thick the ring round a path's first square, and an arrow's shaft, are
 * on tile `ts`: thin, so a short shaft is longer than it is wide. */
export const pathStrokeThickness = (ts: number): number =>
  Math.max(2, Math.round(ts / 14));

/** How far an arrow stays from each outline it joins, on tile `ts`: enough to
 * read as pointing at the sprite rather than stuck into it. */
export const connectGap = (ts: number): number => Math.max(1, Math.round(ts / 24));

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The point of the segment from `a` to `b` nearest `p`. */
function nearestOnSegment(a: Point, b: Point, p: Point): Point {
  const ab = minus(b, a);
  const span = ab.x * ab.x + ab.y * ab.y;
  if (span === 0) return a;
  const ap = minus(p, a);
  const t = Math.max(0, Math.min(1, (ap.x * ab.x + ap.y * ab.y) / span));
  return { x: a.x + t * ab.x, y: a.y + t * ab.y };
}

/** The point of the line through `points` nearest `p`. */
function nearestOnLine(points: readonly Point[], p: Point): Point {
  let best = points[0];
  for (let i = 1; i < points.length; i++) {
    const q = nearestOnSegment(points[i - 1], points[i], p);
    if (distance(q, p) < distance(best, p)) best = q;
  }
  return best;
}

/** Whether the segments `a`–`b` and `c`–`d` cross or touch. */
function segmentsMeet(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const [s1, s2, s3, s4] = [side(a, b, c), side(a, b, d), side(c, d, a), side(c, d, b)];
  if (s1 !== s2 && s3 !== s4) return true;
  // Collinear: meeting is the nearest point being the point itself.
  const on = (p: Point, q: Point, r: Point) =>
    distance(nearestOnSegment(p, q, r), r) === 0;
  return on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
}

const centerOf = (o: Outline): Point =>
  "disc" in o
    ? o.disc.at
    : "rect" in o
      ? { x: o.rect.x + o.rect.w / 2, y: o.rect.y + o.rect.h / 2 }
      : o.stroke.points[0];

/** The points an arrow from `from` to `to` runs between, before either
 * edge: each sprite's middle, or for a stroke its point nearest the other
 * end. Null where two strokes cross. */
function anchors(from: Outline, to: Outline): readonly [Point, Point] | null {
  if ("stroke" in from && "stroke" in to) {
    const [p, q] = [from.stroke.points, to.stroke.points];
    for (let i = 1; i < p.length; i++)
      for (let j = 1; j < q.length; j++)
        if (segmentsMeet(p[i - 1], p[i], q[j - 1], q[j])) return null;
    // Apart, two lines are nearest at a vertex of one of them.
    let best: [Point, Point] = [p[0], nearestOnLine(q, p[0])];
    const consider = (a: Point, b: Point) => {
      if (distance(a, b) < distance(...best)) best = [a, b];
    };
    for (const a of p) consider(a, nearestOnLine(q, a));
    for (const b of q) consider(nearestOnLine(p, b), b);
    return best;
  }
  if ("stroke" in to) {
    const a = centerOf(from);
    return [a, nearestOnLine(to.stroke.points, a)];
  }
  const a = "stroke" in from ? nearestOnLine(from.stroke.points, centerOf(to)) : null;
  return [a ?? centerOf(from), centerOf(to)];
}

/** How far the edge of `o` is from its anchor along the unit vector `u`. */
function reach(o: Outline, u: Point): number {
  if ("disc" in o) return o.disc.r;
  if ("stroke" in o) return o.stroke.width / 2;
  const across = (half: number, k: number) =>
    k === 0 ? Number.POSITIVE_INFINITY : half / Math.abs(k);
  return Math.min(across(o.rect.w / 2, u.x), across(o.rect.h / 2, u.y));
}

/**
 * Where the arrow from the sprite outlined `from` to the one outlined `to`
 * runs on tile `ts`: from the edge of the first, along the line between their
 * middles, to its tip at the edge of the second, {@link connectGap} clear of
 * each. Null where the two overlap or touch, which leaves no room for one.
 */
export function connection(ts: number, from: Outline, to: Outline): Segment | null {
  const ends = anchors(from, to);
  if (ends === null) return null;
  const [a, b] = ends;
  const len = distance(a, b);
  if (len === 0) return null;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const gap = connectGap(ts);
  const start = reach(from, u) + gap;
  const end = len - reach(to, u) - gap;
  if (end - start < 1) return null;
  const at = (d: number): Point => ({ x: a.x + u.x * d, y: a.y + u.y * d });
  return { tail: at(start), tip: at(end) };
}

/**
 * The arrow along `segment` on tile `ts`: a thin shaft, and the head with its
 * tip on the segment's end. On a diagonal link between squares the gap is
 * longer, so the shaft is too and the head sits by its own square: two
 * diagonals crossing at a corner read as a cross of two arrows, not one blot
 * of two heads. A segment shorter than a head is all head, narrowed to keep
 * its shape.
 */
export function drawConnection(
  dr: GameDrawing,
  ts: number,
  { tail, tip }: Segment,
  color: number,
): void {
  const len = distance(tail, tip);
  const u = { x: (tip.x - tail.x) / len, y: (tip.y - tail.y) / len };
  const length = Math.min(pathHeadLength(ts), len);
  const width = (pathHeadWidth(ts) * length) / pathHeadLength(ts);
  if (length < len)
    dr.drawLine(
      { x: Math.round(tail.x), y: Math.round(tail.y) },
      { x: Math.round(tip.x - u.x * length), y: Math.round(tip.y - u.y * length) },
      color,
      pathStrokeThickness(ts),
    );
  drawArrowHead(dr, tip, u, { length, width }, color);
}

/** The arrow from the sprite outlined `from` to the one outlined `to`
 * ({@link connection}), drawn; the segment it runs on, or null where none
 * is drawn. */
export function connect(
  dr: GameDrawing,
  ts: number,
  from: Outline,
  to: Outline,
  color: number,
): Segment | null {
  const segment = connection(ts, from, to);
  if (segment !== null) drawConnection(dr, ts, segment, color);
  return segment;
}

/** The radius of the ring {@link drawPathStart} draws round a disc of radius
 * `inside`. */
const startRadius = (ts: number, inside: number): number =>
  inside + pathStrokeThickness(ts);

/** The outline of a path's first square ringed by {@link drawPathStart}
 * round a disc of radius `inside`. */
export const pathStartOutline = (
  ts: number,
  center: Point,
  inside: number,
): Outline => ({
  disc: { at: center, r: startRadius(ts, inside) },
});

/** The ring round a path's first square, centered at `center`: `color`
 * round a disc of radius `inside` in `surface`, which the square's own
 * content is drawn on after. */
export function drawPathStart(
  dr: GameDrawing,
  ts: number,
  center: Point,
  inside: number,
  color: number,
  surface: number,
): void {
  dr.drawCircle(center, startRadius(ts, inside), color, color);
  dr.drawCircle(center, inside, surface, surface);
}
