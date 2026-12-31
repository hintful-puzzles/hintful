/**
 * What of a board of ropes can be read: how near each other two crossings, a
 * bend and a peg, or a rope and a peg may lie before nothing shows which rope
 * is on top. A move is refused for one reason of these alone
 * ({@link crampedSpots}), a rope at rest is moved apart for {@link PLAIN}, and
 * a deal keeps a board that has none ({@link crowded}).
 */

import { between, distance, lineDist2, segDist2 } from "../../board/plane.ts";
import { need } from "../../contract/need.ts";
import type { Point } from "../../contract/types.ts";
import { type HookedBoard, lineOf } from "./board.ts";
import {
  drawnRopes,
  HOLE_RADIUS,
  meetings,
  overAt,
  PEG_RADIUS,
  ROPE_HALF,
} from "./drawn.ts";
import { crossedAt } from "./geometry.ts";

/** How near two crossings are one spot, in holes: a rope's width with its
 * edges, within which one crossing is painted over the other; and where a third
 * rope runs through there too, which leaves less of either to see. */
const ONE_SPOT = 0.15;
const ONE_SPOT_OF_THREE = 0.2;

/** How far apart two crossings are plain to tell: a rope's width with its
 * edges, and half as much of the board between. Ropes at rest are moved apart
 * toward it, as far as they go. */
const PLAIN = 0.22;

/** A crossing by what tells how much room it takes: where, which rope lies on
 * top and which beneath, and the sine and cosine between them, neither less
 * than 0. */
export interface Weave {
  readonly at: Point;
  readonly top: number;
  readonly low: number;
  readonly sine: number;
  readonly cosine: number;
}

/** The {@link Weave} at `at` of the stretch from `p` to `q` of rope `top` and
 * that from `y` to `z` of rope `low`. */
export function weaveOf(
  at: Point,
  [top, p, q]: readonly [number, Point, Point],
  [low, y, z]: readonly [number, Point, Point],
): Weave {
  const [u, v] = [
    { x: q.x - p.x, y: q.y - p.y },
    { x: z.x - y.x, y: z.y - y.y },
  ];
  const n = distance(p, q) * distance(y, z);
  const sine = Math.abs(u.x * v.y - u.y * v.x) / n;
  return { at, top, low, sine, cosine: Math.abs(u.x * v.x + u.y * v.y) / n };
}

/** The most room two crossings are asked to have: ropes nearly along each other
 * would ask for all there is. */
export const MOST_ROOM = 0.4;

/** How far apart two crossings are plain to tell: where a rope goes over at the
 * one and under at the other, as in a ring of three, as far as the ropes there
 * overlap along it, the farther the more aslant they cross; and else
 * {@link PLAIN}. */
export function roomFor(p: Weave, q: Weave): number {
  const [through, back] = [p.top === q.low, p.low === q.top];
  if (through === back) return PLAIN;
  const along = ({ sine, cosine }: Weave) => (ROPE_HALF * (1 + cosine)) / sine;
  return Math.max(PLAIN, Math.min(MOST_ROOM, along(p) + along(q) + ROPE_HALF));
}

/** The least two crossings of a deal lie apart, and a bend from a peg. */
const CROSSINGS_APART = 0.2;
const FROM_PEG = 0.5;

/** How far apart the two bends of one hook of a deal lie at most. */
const ONE_HOOK = 0.6;

/** The sharpest a rope of a deal bends. */
const SHARPEST = Math.PI / 7;

/** A crossing as drawn: where, of which ropes, and whether the first lies
 * over. */
interface DrawnCrossing extends Point {
  readonly a: number;
  readonly b: number;
  readonly over: boolean;
}

/** Every crossing of two ropes of `board`, as they are drawn. */
function drawnCrossings(board: HookedBoard): DrawnCrossing[] {
  const ropes = drawnRopes(board);
  return ropes.flatMap((s, a) =>
    ropes.flatMap((t, b) => {
      if (s === null || t === null || b <= a) return [];
      return meetings(s.at, t.at).map(([x, y]) => {
        const i = Math.floor(x);
        return {
          a,
          b,
          ...between(s.at[i], s.at[i + 1], x - i),
          over: overAt(board.crossings, a, s.of[i], b, t.of[Math.floor(y)]),
        };
      });
    }),
  );
}

/** How many places two ropes of `board` lie over each other and under in one
 * spot, as they are drawn. */
export function crampedSpots(board: HookedBoard): number {
  const met = drawnCrossings(board);
  const cramped = (p: DrawnCrossing, q: DrawnCrossing): boolean => {
    if (p.a !== q.a || p.b !== q.b || p.over === q.over) return false;
    const d = distance(p, q);
    if (d >= ONE_SPOT_OF_THREE) return false;
    const hub = between(p, q, 0.5);
    return (
      d < ONE_SPOT ||
      met.some(
        (c) => (c.a !== p.a || c.b !== p.b) && distance(c, hub) < ONE_SPOT_OF_THREE,
      )
    );
  };
  return met.reduce(
    (n, p, i) => n + met.slice(i + 1).filter((q) => cramped(p, q)).length,
    0,
  );
}

/** For each socket of `board`, whether a rope is drawn over some of its hole:
 * what then lies there, and so where an end put in it would run, is hard to
 * see. */
export function coveredHoles(board: HookedBoard): boolean[] {
  const ropes = drawnRopes(board).flatMap((r) => (r === null ? [] : [r.at]));
  const near = (HOLE_RADIUS + ROPE_HALF) ** 2;
  return board.sockets.map((s) => ropes.some((line) => lineDist2(s, line) < near));
}

/** Whether the segment from `a` to `b` comes within `d` of `p`. */
const passes = (p: Point, a: Point, b: Point, d: number): boolean =>
  segDist2(p, a, b) < d * d;

/** Whether `near`, a line's stretches near something, has the line leave it
 * and come back: a rope passes its own peg once. */
const returns = (near: readonly boolean[]): boolean =>
  near.slice(near.indexOf(true), near.lastIndexOf(true)).includes(false);

/** Whether `line` bends more sharply than {@link SHARPEST} at its point `i`. */
function sharpAt(line: readonly Point[], i: number): boolean {
  if (i === 0 || i === line.length - 1) return false;
  const [p, v, q] = [line[i - 1], line[i], line[i + 1]];
  const dot = (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y);
  return dot > Math.cos(SHARPEST) * distance(p, v) * distance(q, v);
}

/** Why a board is hard to read, or `null`: a rope across a peg, a rope across
 * itself, a sharp bend or one near a peg, or crossings that crowd each other.
 * Play may come to such a board; a deal keeps none. */
export function crowded(board: HookedBoard): string | null {
  const lines = board.ropes.map((_, a) => lineOf(board, a));
  if (board.crossings.some((c) => c.a === c.b)) return "a rope across itself";
  const pegs = board.ropes.flatMap((r, a) =>
    (r?.ends ?? []).map((s) => ({ a, at: board.sockets[s] })),
  );
  const bends = board.ropes.flatMap((r) => r?.bends ?? []);
  if (bends.some((v) => pegs.some(({ at }) => distance(at, v) < FROM_PEG)))
    return "a bend at a peg";
  // A hook is plainest where both its ropes bend, each through the other.
  if (bends.some((v) => bends.filter((u) => distance(u, v) < ONE_HOOK).length < 2))
    return "a rope hooked on a straight one";
  if (lines.some((l) => l.some((_, i) => sharpAt(l, i)))) return "a sharp bend";
  const across = lines.some((l, r) =>
    pegs.some(({ a, at }) => {
      const near = l
        .slice(1)
        .map((p, i) => passes(at, l[i], p, PEG_RADIUS + ROPE_HALF));
      return a === r ? returns(near) : near.includes(true);
    }),
  );
  if (across) return "a rope over a peg";
  if (crampedSpots(board) > 0) return "a rope over and under another in one spot";
  const met = board.crossings.map(({ a, i, b, j, over }) => {
    const [p, q] = [lines[a][i], lines[a][i + 1]];
    const [y, z] = [lines[b][j], lines[b][j + 1]];
    const at = between(p, q, need(crossedAt(p, q, y, z), "where two stretches cross"));
    return over ? weaveOf(at, [a, p, q], [b, y, z]) : weaveOf(at, [b, y, z], [a, p, q]);
  });
  const close = met.some((p, i) =>
    met.slice(i + 1).some((q) => {
      const room = roomFor(p, q);
      return distance(p.at, q.at) < (room > PLAIN ? room : CROSSINGS_APART);
    }),
  );
  return close ? "crossings piled up" : null;
}

/** How far round a bend is one spot of the board, in holes, and how many
 * ropes run through one before it is a tangle of its own. */
const SPOT = 0.7;
const IN_A_SPOT = 2;

/** How much of `board` is tangled in few spots: for each bend, the ropes past
 * its hook's two that run by it. The owner's playtest: better not all the
 * ropes tangled in one. */
export function bunched(board: HookedBoard): number {
  const lines = board.ropes.map((_, a) => lineOf(board, a));
  const by = (v: Point) =>
    lines.filter((l) => l.some((q, i) => i > 0 && passes(v, l[i - 1], q, SPOT))).length;
  return board.ropes
    .flatMap((r) => r?.bends ?? [])
    .reduce((n, v) => n + Math.max(0, by(v) - IN_A_SPOT), 0);
}
