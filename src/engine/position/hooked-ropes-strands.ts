/**
 * A board of hooked ropes (`hooked-ropes.ts`) as it is drawn: each rope along
 * its own line with a loop at each bend; and which boards are plain to read, the only ones a
 * deal gives.
 */

import type { Point } from "../contract/types.ts";
import { crampedSpots, type HookedBoard, lineOf } from "./hooked-ropes.ts";
import { rounded, type Strand } from "./hooked-ropes-loops.ts";
import { crossedAt } from "./hooked-ropes-sweep.ts";

/** A peg's radius. */
export const PEG_RADIUS = 0.22;

/** An empty hole's radius. */
export const HOLE_RADIUS = 1 / 6;

/** Half a rope's width with its edge. */
const ROPE_HALF = 0.06;

/** Each rope as drawn, `null` for one off the board. */
export const strandsOf = (board: HookedBoard): (Strand | null)[] =>
  board.ropes.map((r, a) => (r === null ? null : rounded(lineOf(board, a))));

function segmentDistance(p: Point, a: Point, b: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l2 = dx ** 2 + dy ** 2;
  const f = l2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  const t = Math.max(0, Math.min(1, f));
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** The least two crossings of a deal lie apart, and a bend from a peg, in
 * holes. */
const CROSSINGS_APART = 0.2;
const FROM_PEG = 0.5;

/** How far apart the two bends of one hook lie at most. */
const ONE_HOOK = 0.6;

/** The sharpest a rope of a deal bends. */
const SHARPEST = Math.PI / 7;

/** Whether `near`, a line's stretches near something, has the line leave it
 * and come back: a rope passes its own peg once. */
const returns = (near: readonly boolean[]): boolean =>
  near.slice(near.indexOf(true), near.lastIndexOf(true)).includes(false);

/** Why a board is hard to read, or `null`: a rope across a peg, a rope across
 * itself, a sharp bend or one near a peg, or crossings that crowd each other. Play may come to such a board; a deal keeps none. */
export function crowded(board: HookedBoard): string | null {
  const lines = board.ropes.map((_, a) => lineOf(board, a));
  if (board.crossings.some((c) => c.a === c.b)) return "a rope across itself";
  const pegs = board.ropes.flatMap((r, a) =>
    (r?.ends ?? []).map((s) => ({ a, at: board.sockets[s] })),
  );
  const bends = board.ropes.flatMap((r) => r?.bends ?? []);
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  if (bends.some((v) => pegs.some(({ at }) => far(at, v) < FROM_PEG)))
    return "a bend at a peg";
  // A hook is plainest where both its ropes bend, each through the other.
  if (bends.some((v) => bends.filter((u) => far(u, v) < ONE_HOOK).length < 2))
    return "a rope hooked on a straight one";
  const sharp = lines.some((l) =>
    l.some((v, i) => {
      if (i === 0 || i === l.length - 1) return false;
      const [p, q] = [l[i - 1], l[i + 1]];
      const dot = (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y);
      return dot > Math.cos(SHARPEST) * far(p, v) * far(q, v);
    }),
  );
  if (sharp) return "a sharp bend";
  const across = lines.some((l, r) =>
    pegs.some(({ a, at }) => {
      const near = l
        .slice(1)
        .map((p, i) => segmentDistance(at, l[i], p) < PEG_RADIUS + ROPE_HALF);
      return a === r ? returns(near) : near.includes(true);
    }),
  );
  if (across) return "a rope over a peg";
  if (crampedSpots(board) > 0) return "a rope over and under another in one spot";
  const at = board.crossings.map(({ a, i, b, j }) => {
    const [p, q] = [lines[a][i], lines[a][i + 1]];
    const t = crossedAt(p, q, lines[b][j], lines[b][j + 1]) as number;
    return { x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) };
  });
  const close = (ps: readonly Point[], d: number) =>
    ps.some((p, i) => ps.slice(i + 1).some((q) => far(p, q) < d));
  return close(at, CROSSINGS_APART) ? "crossings piled up" : null;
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
    lines.filter((l) =>
      l.some((q, i) => i > 0 && segmentDistance(v, l[i - 1], q) < SPOT),
    ).length;
  return board.ropes
    .flatMap((r) => r?.bends ?? [])
    .reduce((n, v) => n + Math.max(0, by(v) - IN_A_SPOT), 0);
}
