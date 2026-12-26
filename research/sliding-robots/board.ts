/**
 * The board of sliding robots, a search of it, and the reading of a line back
 * from the target. The first robot is the marked one.
 */

import type { RandomState } from "../../src/engine/random/index.ts";
import { randomUpto } from "../../src/engine/random/index.ts";

/** Up, right, down, left. */
export const WAYS = [0, 1, 2, 3] as const;
export const back = (d: number): number => (d + 2) % 4;

export interface Board {
  readonly w: number;
  readonly h: number;
  /** Per square and way, the square beside it, or -1 at a wall or the edge. */
  readonly next: Int16Array;
}

/** A board with no walls but its edge. */
function openBoard(w: number, h: number): Board {
  const next = new Int16Array(w * h * 4);
  for (let c = 0; c < w * h; c++) {
    const [x, y] = [c % w, Math.floor(c / w)];
    next[c * 4] = y > 0 ? c - w : -1;
    next[c * 4 + 1] = x < w - 1 ? c + 1 : -1;
    next[c * 4 + 2] = y < h - 1 ? c + w : -1;
    next[c * 4 + 3] = x > 0 ? c - 1 : -1;
  }
  return { w, h, next };
}

/** Puts a wall on side `d` of `c`, and on the other side of it. */
function wall({ next }: Board, c: number, d: number): void {
  const o = next[c * 4 + d] ?? -1;
  if (o === -1) return;
  next[c * 4 + d] = -1;
  next[o * 4 + back(d)] = -1;
}

/** Lays right-angled pairs of walls, no two touching, and stubs on the edge, as
 * the board game's own boards have them. */
export function layWalls(
  w: number,
  h: number,
  corners: number,
  stubs: number,
  rng: RandomState,
): Board {
  const b = openBoard(w, h);
  const taken = new Uint8Array(w * h);
  let left = corners;
  for (let tries = 0; left > 0 && tries < 200; tries++) {
    const [x, y] = [1 + randomUpto(rng, w - 2), 1 + randomUpto(rng, h - 2)];
    const c = y * w + x;
    if (taken[c]) continue;
    const d = randomUpto(rng, 4);
    wall(b, c, d);
    wall(b, c, (d + 1) % 4);
    for (const dy of [-w, 0, w]) for (const dx of [-1, 0, 1]) taken[c + dy + dx] = 1;
    left--;
  }
  for (let i = 0; i < stubs; i++) {
    const side = i % 4;
    const at = 1 + randomUpto(rng, (side % 2 === 0 ? w : h) - 3);
    const c = [at, at * w + w - 1, (h - 1) * w + at, at * w][side] ?? 0;
    wall(b, c, side % 2 === 0 ? 1 : 2);
  }
  return b;
}

/** Where a robot on `c` stops going `d`, the others standing on `at`. */
export function slide(b: Board, at: readonly number[], c: number, d: number): number {
  for (let here = c; ; ) {
    const n = b.next[here * 4 + d] ?? -1;
    if (n === -1 || at.includes(n)) return here;
    here = n;
  }
}

export interface Move {
  readonly robot: number;
  readonly way: number;
  readonly from: number;
  readonly to: number;
}

/** Every move there is with the robots standing on `at`. */
function movesFrom(b: Board, at: readonly number[]): Move[] {
  return at.flatMap((from, robot) =>
    WAYS.map((way) => ({ robot, way, from, to: slide(b, at, from, way) })).filter(
      (m) => m.to !== from,
    ),
  );
}

const pack = (at: readonly number[]): number => {
  // The helpers are told apart only by where they stand.
  const rest = at.slice(1).sort((a, z) => a - z);
  let key = at[0] ?? 0;
  for (const c of rest) key = key * 128 + c;
  return key;
};

export interface Reached {
  /** Per square, the fewest moves that bring the marked robot there, or -1. */
  readonly far: Int8Array;
  readonly positions: number;
}

/** The fewest moves to every square for the marked robot, one search for every
 * target: a target is then picked by the length wanted. */
export function reach(
  b: Board,
  start: readonly number[],
  deepest: number,
  cap: number,
): Reached {
  const far = new Int8Array(b.w * b.h).fill(-1);
  far[start[0] ?? 0] = 0;
  const seen = new Set([pack(start)]);
  let level: number[][] = [[...start]];
  for (
    let depth = 1;
    depth <= deepest && level.length > 0 && seen.size < cap;
    depth++
  ) {
    const after: number[][] = [];
    for (const at of level)
      for (const { robot, to } of movesFrom(b, at)) {
        const then = at.with(robot, to);
        const key = pack(then);
        if (seen.has(key)) continue;
        seen.add(key);
        if (robot === 0 && far[to] === -1) far[to] = depth;
        after.push(then);
      }
    level = after;
  }
  return { far, positions: seen.size };
}

/** The fewest moves of one robot alone to each square, the others standing. */
export function alone(b: Board, at: readonly number[], robot: number): Int16Array {
  const others = at.filter((_, i) => i !== robot);
  const far = new Int16Array(b.w * b.h).fill(-1);
  const from = at[robot] ?? 0;
  far[from] = 0;
  const queue = [from];
  for (const c of queue)
    for (const d of WAYS) {
      const to = slide(b, others, c, d);
      if (far[to] !== -1) continue;
      far[to] = (far[c] ?? 0) + 1;
      queue.push(to);
    }
  return far;
}

/** A floor on the marked robot's moves: as if it could stop anywhere. */
export function floorTo(b: Board, target: number): Int16Array {
  const far = new Int16Array(b.w * b.h).fill(99);
  far[target] = 0;
  const queue = [target];
  for (const c of queue)
    for (const d of WAYS)
      for (let n = b.next[c * 4 + d] ?? -1; n !== -1; n = b.next[n * 4 + d] ?? -1)
        if (far[n] === 99) {
          far[n] = (far[c] ?? 0) + 1;
          queue.push(n);
        }
  return far;
}

/** Every line of exactly the fewest moves, up to `cap`. */
export function lines(
  b: Board,
  start: readonly number[],
  target: number,
  length: number,
  cap: number,
): Move[][] {
  const floor = floorTo(b, target);
  const out: Move[][] = [];
  const line: Move[] = [];
  const dead = new Map<string, number>();
  const from = (at: readonly number[]): boolean => {
    if (at[0] === target) {
      out.push([...line]);
      return true;
    }
    const left = length - line.length;
    if (left === 0 || (floor[at[0] ?? 0] ?? 99) > left || out.length >= cap)
      return false;
    const key = at.join();
    if ((dead.get(key) ?? -1) >= left) return false;
    let any = false;
    for (const m of movesFrom(b, at)) {
      line.push(m);
      if (from(at.with(m.robot, m.to))) any = true;
      line.pop();
    }
    if (!any && out.length < cap) dead.set(key, left);
    return any;
  };
  from(start);
  return out;
}

/** What a move of a line is for, read back from the target. */
export type Purpose =
  | { readonly kind: "target" }
  /** It stands where a later move is brought to a stop. */
  | { readonly kind: "stop"; readonly by: number }
  /** It leaves a square a later move crosses or lands on. */
  | { readonly kind: "clear"; readonly by: number }
  /** The same robot goes on from here, to a move that has a purpose. */
  | { readonly kind: "onward"; readonly by: number }
  | { readonly kind: "none" };

/** What a robot moving as `m` would have crossed next, had it not stopped: a
 * square, or -1 at a wall. */
const beyond = (b: Board, m: Move): number => b.next[m.to * 4 + m.way] ?? -1;

/** Whether `m` crosses or lands on `square`. */
function crosses(b: Board, m: Move, square: number): boolean {
  for (let c = m.from; c !== m.to; ) {
    c = b.next[c * 4 + m.way] ?? m.to;
    if (c === square) return true;
  }
  return false;
}

export function purposes(b: Board, line: readonly Move[]): Purpose[] {
  return line.map((m, i): Purpose => {
    if (i === line.length - 1) return { kind: "target" };
    const next = line.findIndex((o, j) => j > i && o.robot === m.robot);
    const until = next === -1 ? line.length : next;
    const stopped = line.findIndex(
      (o, j) => j > i && j < until && beyond(b, o) === m.to,
    );
    if (stopped !== -1) return { kind: "stop", by: stopped };
    if (next !== -1) return { kind: "onward", by: next };
    const through = line.findIndex((o, j) => j > i && crosses(b, o, m.from));
    return through === -1 ? { kind: "none" } : { kind: "clear", by: through };
  });
}

/** The line as legs: a robot's moves up to one another robot or the target needs.
 * What a player holds in the head is the legs. */
export interface Leg {
  readonly robot: number;
  readonly first: number;
  readonly last: number;
  readonly purpose: Purpose;
}

export function legs(line: readonly Move[], why: readonly Purpose[]): Leg[] {
  const out: Leg[] = [];
  const open = new Map<number, number>();
  line.forEach((m, i) => {
    const first = open.get(m.robot) ?? i;
    const p = why[i] ?? { kind: "none" };
    if (p.kind === "onward") open.set(m.robot, first);
    else {
      open.delete(m.robot);
      out.push({ robot: m.robot, first, last: i, purpose: p });
    }
  });
  return out;
}
