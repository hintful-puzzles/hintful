/**
 * First cells laid as the walls of crossing runs (`first.crossed`): the first
 * row and column whole, and among the rest walls that leave every open square
 * in a run of two or more each way, the open squares joined.
 */

import { shuffle } from "../../board/shuffle.ts";
import { orbitOf } from "../../board/symmetry.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import type { RandomState } from "../../random/index.ts";
import type { CrossedWalls } from "../sample.ts";

/** The most squares one wall may take with it, its orbit and every square it
 * leaves in a run of one: more would empty a corner of the board. */
const MOST_AT_ONCE = 6;

/** The runs of open squares of a `w` by `h` board, across and then down. */
function runsOf(w: number, h: number, wall: Uint8Array): number[][] {
  const runs: number[][] = [];
  const read = (from: number, step: number, length: number): void => {
    let run: number[] = [];
    for (let i = 0; i < length; i++) {
      const c = from + i * step;
      if (wall[c]) {
        if (run.length > 0) runs.push(run);
        run = [];
      } else run.push(c);
    }
    if (run.length > 0) runs.push(run);
  };
  for (let y = 0; y < h; y++) read(y * w, 1, w);
  for (let x = 0; x < w; x++) read(x, w, h);
  return runs;
}

/** Whether the open squares are one piece, joined side to side. */
function joined(w: number, wall: Uint8Array): boolean {
  const start = wall.indexOf(0);
  if (start < 0) return false;
  const seen = new Set([start]);
  // The set grows under the loop.
  for (const c of seen) {
    const x = c % w;
    const beside = [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w];
    for (const d of beside) if (d >= 0 && d < wall.length && wall[d] === 0) seen.add(d);
  }
  return seen.size === wall.filter((v) => v === 0).length;
}

/** `wall` with `c` and its orbit walled, and every square that leaves in a run
 * of one; `null` where that takes too many or parts the open squares. */
function walled(
  w: number,
  h: number,
  wall: Uint8Array,
  c: number,
  orbits: readonly (readonly number[])[],
): Uint8Array | null {
  const next = wall.slice();
  let taken = 0;
  const take = (d: number): void => {
    for (const o of orbits[d])
      if (next[o] === 0) {
        next[o] = 1;
        taken++;
      }
  };
  take(c);
  for (;;) {
    const alone = runsOf(w, h, next).filter((run) => run.length === 1);
    if (alone.length === 0) break;
    for (const [d] of alone) take(d);
    if (taken > MOST_AT_ONCE) return null;
  }
  return taken <= MOST_AT_ONCE && joined(w, next) ? next : null;
}

/** One layout of a `w` by `h` board inside the frame, or `null` where a run
 * stays longer than it may. */
function laid(
  w: number,
  h: number,
  { share, longest, symmetry }: CrossedWalls,
  rs: RandomState,
): Uint8Array | null {
  const orbits = Array.from({ length: w * h }, (_, c) =>
    orbitOf(symmetry ?? "none", w, h, c),
  );
  let wall = new Uint8Array(w * h);
  const long = () => runsOf(w, h, wall).filter((run) => run.length > longest);
  for (;;) {
    const over = long();
    const walls = wall.reduce((n, v) => n + v, 0);
    if (over.length === 0 && walls >= share * w * h) return wall;
    const from = over.length > 0 ? over.flat() : [...wall.keys()];
    const open = from.filter((c) => wall[c] === 0);
    shuffle(open, rs);
    let next: Uint8Array | null = null;
    for (const c of open) {
      next = walled(w, h, wall, c, orbits);
      if (next !== null) break;
    }
    // No wall more fits: the layout is as full as it gets.
    if (next === null) return over.length === 0 ? wall : null;
    wall = Uint8Array.from(next);
  }
}

/** Every cell of a `w` by `h` board, 1 on a wall and 0 where it is open. */
export function crossedWalls(
  w: number,
  h: number,
  told: CrossedWalls,
  rs: RandomState,
): Uint8Array {
  const attempt = retryLimit(`deal: crossing runs (${w}x${h})`);
  for (;;) {
    attempt();
    const inside = laid(w - 1, h - 1, told, rs);
    if (inside === null) continue;
    return Uint8Array.from({ length: w * h }, (_, c) => {
      const x = c % w;
      const y = Math.floor(c / w);
      return x === 0 || y === 0 ? 1 : inside[(y - 1) * (w - 1) + x - 1];
    });
  }
}
