/**
 * A trail through every square of a grid, each step any distance along a
 * line of one of the eight directions (upstream signpost.c's
 * `new_game_fill`): grown from its head and its tail by turns until it is
 * whole, its two halves kept only where the one's end lines up with the
 * other's.
 */

import { type RandomState, randomUpto } from "../random/index.ts";

/** The eight steps, from up and on clockwise. */
const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];

/** The direction, 1 up and on clockwise to 8, that square `b` lies in from
 * `a`, 0 where none does. */
export function directionTo(w: number, a: number, b: number): number {
  const dx = (b % w) - (a % w);
  const dy = Math.floor(b / w) - Math.floor(a / w);
  if ((dx === 0 && dy === 0) || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)))
    return 0;
  return 1 + DX.findIndex((x, d) => x === Math.sign(dx) && DY[d] === Math.sign(dy));
}

/** The squares not yet on the trail along the lines from `at`, nearest
 * first, direction by direction. */
function reach(w: number, h: number, used: Uint8Array, at: number): number[] {
  const out: number[] = [];
  for (let d = 0; d < 8; d++)
    for (let x = (at % w) + DX[d], y = Math.floor(at / w) + DY[d]; ; ) {
      if (x < 0 || y < 0 || x >= w || y >= h) break;
      if (used[y * w + x] === 0) out.push(y * w + x);
      x += DX[d];
      y += DY[d];
    }
  return out;
}

/**
 * The squares of a trail from `head` to `tail`, in order, or `null` where
 * this draw met a dead end or its halves did not line up.
 */
export function growTrail(
  w: number,
  h: number,
  rs: RandomState,
  head: number,
  tail: number,
): number[] | null {
  const n = w * h;
  const used = new Uint8Array(n);
  used[head] = 1;
  used[tail] = 1;
  const fromHead = [head];
  const fromTail = [tail];
  let filled = 2;
  /** Grows one half: a step drawn, and on while one square alone is open. */
  const grow = (half: number[]): boolean => {
    let open = reach(w, h, used, half[half.length - 1]);
    do {
      if (open.length === 0) return false;
      const next = open[randomUpto(rs, open.length)];
      used[next] = 1;
      half.push(next);
      filled++;
      open = reach(w, h, used, next);
    } while (open.length === 1);
    return true;
  };
  while (filled < n) {
    if (!grow(fromHead)) return null;
    if (filled === n) break;
    if (!grow(fromTail)) return null;
  }
  const last = fromHead[fromHead.length - 1];
  if (directionTo(w, last, fromTail[fromTail.length - 1]) === 0) return null;
  return [...fromHead, ...fromTail.reverse()];
}
