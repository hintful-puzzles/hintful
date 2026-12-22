/**
 * A board of hooked ropes (`hooked-ropes.ts`) as it is drawn: each rope along
 * its own line with its bends rounded, the rope on top at each crossing the
 * one the board says; and which boards are plain to read, the only ones a
 * deal gives.
 */

import type { Point } from "../contract/types.ts";
import { type Crossing, type HookedBoard, lineOf } from "./hooked-ropes.ts";
import { crossedAt } from "./hooked-ropes-sweep.ts";

/** A peg's radius. */
export const PEG_RADIUS = 0.22;

/** An empty hole's radius. */
export const HOLE_RADIUS = 1 / 6;

/** Half a rope's width with its edge. */
const ROPE_HALF = 0.06;

/** How far from a bend a rope starts to round it. */
const ROUND = 0.16;

/** A drawn rope: its points, and for each stretch from one to the next, the
 * segment of the rope's line it is of. */
export interface Strand {
  readonly at: readonly Point[];
  readonly of: readonly number[];
}

/** `line` with its bends rounded. */
export function rounded(line: readonly Point[]): Strand {
  const at: Point[] = [line[0]];
  const of: number[] = [];
  const on = (p: Point, q: Point, d: number): Point => {
    const n = Math.hypot(q.x - p.x, q.y - p.y);
    return { x: p.x + ((q.x - p.x) * d) / n, y: p.y + ((q.y - p.y) * d) / n };
  };
  for (let i = 1; i + 1 < line.length; i++) {
    const [p, v, q] = [line[i - 1], line[i], line[i + 1]];
    const half = (o: Point) => Math.hypot(o.x - v.x, o.y - v.y) / 2.1;
    const cut = Math.min(ROUND, half(p), half(q));
    const [a, b] = [on(v, p, cut), on(v, q, cut)];
    for (let k = 0; k <= 8; k++) {
      const f = k / 8;
      const [s, t, u] = [(1 - f) ** 2, 2 * f * (1 - f), f ** 2];
      at.push({ x: s * a.x + t * v.x + u * b.x, y: s * a.y + t * v.y + u * b.y });
      of.push(k <= 4 ? i - 1 : i);
    }
  }
  at.push(line[line.length - 1]);
  of.push(line.length - 2);
  return { at, of };
}

/** Each rope as drawn, `null` for one off the board. */
export const strandsOf = (board: HookedBoard): (Strand | null)[] =>
  board.ropes.map((r, a) => (r === null ? null : rounded(lineOf(board, a))));

/** Where two drawn lines cross, each as its place along both: the stretch and
 * how far along it, as one number. */
export function meetings(s: readonly Point[], t: readonly Point[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < s.length; i++)
    for (let j = 0; j + 1 < t.length; j++) {
      const u = crossedAt(s[i], s[i + 1], t[j], t[j + 1]);
      if (u === null) continue;
      out.push([i + u, j + (crossedAt(t[j], t[j + 1], s[i], s[i + 1]) as number)]);
    }
  return out;
}

/** Whether rope `a` lies over rope `b`, not a lower one, where segments `i` of
 * the one and `j` of the other cross as drawn: as the board says there, or
 * where rounding took the crossing round a bend, at the nearest. */
export function overAt(
  { crossings }: HookedBoard,
  a: number,
  i: number,
  b: number,
  j: number,
): boolean {
  let best: Crossing | null = null;
  let least = Infinity;
  for (const c of crossings) {
    if (c.a !== a || c.b !== b) continue;
    const off = Math.abs(c.i - i) + Math.abs(c.j - j);
    if (off < least) [best, least] = [c, off];
  }
  return best?.over ?? true;
}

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
