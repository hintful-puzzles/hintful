/**
 * Divide a rectangle into equally-sized connected ominoes at random (upstream
 * `divvy.c`'s `divvy_rectangle`).
 *
 * Callers read the returned `Dsf` for membership only (Solo's `blocksFromDsf`
 * numbers regions by first appearance), so the partition feeds a desc and the
 * root choice does not.
 */

import { Dsf } from "../board/dsf.ts";
import { shuffle } from "../board/shuffle.ts";
import { RetryLimitExceeded } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/**
 * `addremcommon`: walk the eight 8-adjacent neighbors of `(x, y)` in cyclic
 * order and count transitions between "owned by `val`" and "not owned". Returns
 * true iff that count is exactly 2 — the criterion that adding the square to (or
 * removing it from) omino `val` keeps the omino simply connected. First requires
 * 4-adjacency to `val`.
 */
function addremcommon(
  w: number,
  h: number,
  x: number,
  y: number,
  own: Int32Array,
  val: number,
): boolean {
  const neighbors = new Int32Array(8);
  for (let dir = 0; dir < 8; dir++) {
    const dx = (dir & 3) === 2 ? 0 : dir > 2 && dir < 6 ? 1 : -1;
    const dy = (dir & 3) === 0 ? 0 : dir < 4 ? -1 : 1;
    const sx = x + dx;
    const sy = y + dy;
    neighbors[dir] = sx < 0 || sx >= w || sy < 0 || sy >= h ? -1 : own[sy * w + sx];
  }

  // 4-adjacency check (directions 0/2/4/6 are the orthogonal neighbors).
  if (
    neighbors[0] !== val &&
    neighbors[2] !== val &&
    neighbors[4] !== val &&
    neighbors[6] !== val
  )
    return false;

  let count = 0;
  for (let dir = 0; dir < 8; dir++) {
    const next = (dir + 1) & 7;
    if ((neighbors[dir] === val) !== (neighbors[next] === val)) count++;
  }
  return count === 2;
}

/** One attempt's working state (upstream `divvy_rectangle_attempt`'s locals). */
interface Divvy {
  readonly w: number;
  readonly h: number;
  readonly k: number;
  readonly n: number;
  readonly wh: number;
  /** The squares in random order; prevents directional bias and feeds the BFS. */
  readonly order: number[];
  /** Scratch: the incomplete ominoes, then the BFS's back-pointer table. */
  readonly tmp: Int32Array;
  /** Each square's omino, or -1 where unclaimed. */
  readonly own: Int32Array;
  readonly sizes: Int32Array;
  readonly queue: Int32Array;
  /** By square and direction, the 4-adjacent omino it could be added to, or -1. */
  readonly addable: Int32Array;
  /** By square, whether it can be removed from its omino. */
  readonly removable: Uint8Array;
}

/**
 * One attempt at partitioning a `w × h` rectangle into `n = w*h/k` ominoes of
 * size `k` (upstream `divvy_rectangle_attempt`). Returns a `w*h`-sized `Dsf` of
 * the partition, or `null` if this attempt got stuck (the caller retries).
 */
function divvyRectangleAttempt(
  w: number,
  h: number,
  k: number,
  rng: RandomState,
): Dsf | null {
  const wh = w * h;
  const n = (wh / k) | 0;
  const d: Divvy = {
    w,
    h,
    k,
    n,
    wh,
    order: Array.from({ length: wh }, (_, i) => i),
    tmp: new Int32Array(wh),
    own: new Int32Array(wh).fill(-1),
    sizes: new Int32Array(n),
    queue: new Int32Array(n),
    addable: new Int32Array(wh * 4),
    removable: new Uint8Array(wh),
  };
  shuffle(d.order, rng);

  // Choose a starting square for each omino (the first n of the shuffled order).
  for (let i = 0; i < n; i++) {
    d.own[d.order[i]] = i;
    d.sizes[i] = 1;
  }

  while (true) {
    markMoves(d);
    const start = randomIncomplete(d, rng);
    if (start < 0) break;
    if (!growOne(d, start)) return null;
  }

  // Build the output dsf: merge each square with a fixed representative of its
  // omino (the highest-indexed square owning it).
  const { tmp, own } = d;
  for (let i = 0; i < wh; i++) tmp[own[i]] = i;
  const ret = new Dsf(wh);
  for (let i = 0; i < wh; i++) ret.merge(i, tmp[own[i]]);
  return ret;
}

/** For each square, whether it can be removed from its omino and to which
 * 4-adjacent ominoes it could be added (ignoring contention). */
function markMoves(d: Divvy): void {
  const { w, h, own, sizes } = d;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const yx = y * w + x;
      const curr = own[yx];
      d.removable[yx] =
        curr >= 0 && (sizes[curr] === 1 || addremcommon(w, h, x, y, own, curr)) ? 1 : 0;
      for (let dir = 0; dir < 4; dir++)
        d.addable[yx * 4 + dir] = addableTo(d, x, y, dir);
    }
  }
}

/** The omino beside `(x, y)` in direction `dir` the square could join, or -1. */
function addableTo(d: Divvy, x: number, y: number, dir: number): number {
  const { w, h, own } = d;
  const sx = x + (dir === 0 ? -1 : dir === 1 ? 1 : 0);
  const sy = y + (dir === 2 ? -1 : dir === 3 ? 1 : 0);
  if (sx < 0 || sx >= w || sy < 0 || sy >= h) return -1;
  const other = own[sy * w + sx];
  if (other < 0 || other === own[y * w + x]) return -1;
  return addremcommon(w, h, x, y, own, other) ? other : -1;
}

/** A random incomplete omino to expand, or -1 when all are complete. */
function randomIncomplete(d: Divvy, rng: RandomState): number {
  let j = 0;
  for (let i = 0; i < d.n; i++) if (d.sizes[i] < d.k) d.tmp[j++] = i;
  return j === 0 ? -1 : d.tmp[randomUpto(rng, j)];
}

/** Whether square `sq` can be added to omino `j` as the ominoes now lie. */
function canJoin(d: Divvy, sq: number, j: number): boolean {
  for (let dir = 0; dir < 4; dir++)
    if (d.addable[sq * 4 + dir] === j)
      return addremcommon(d.w, d.h, sq % d.w, (sq / d.w) | 0, d.own, j);
  return false;
}

/**
 * BFS outward from omino `start` across the space of ominoes, until one can
 * take an unclaimed square; then each omino on the trail takes a square from
 * the next, and `start` grows by one. Returns false where the BFS exhausts.
 * `tmp` is the back-pointer table: `tmp[2*i]` is the omino `i` was reached
 * from, `tmp[2*i+1]` the square it stole from that omino.
 */
function growOne(d: Divvy, start: number): boolean {
  const { n, tmp, queue, own } = d;
  for (let i = 0; i < n; i++) {
    tmp[2 * i] = -1;
    tmp[2 * i + 1] = -1;
  }
  let qhead = 0;
  let qtail = 0;
  queue[qtail++] = start;
  tmp[2 * start] = -2; // special: starting point
  tmp[2 * start + 1] = -2;

  while (qhead < qtail) {
    const j = queue[qhead];
    // Temporarily un-own the square j had stolen, so adjacency calcs don't
    // assume it belongs to j.
    const tmpsq = tmp[2 * j + 1];
    if (tmpsq >= 0) own[tmpsq] = -3;
    const sq = unclaimedFor(d, j, tmpsq);
    if (sq >= 0) {
      // Restore the temporarily removed square before shifting ownerships.
      if (tmpsq >= 0) own[tmpsq] = j;
      shiftAlong(d, sq, j);
      return true;
    }
    qtail = queuePoachers(d, j, qtail);
    if (tmpsq >= 0) own[tmpsq] = j;
    qhead++;
  }
  return false;
}

/** An unclaimed square omino `j` can expand into, or -1. */
function unclaimedFor(d: Divvy, j: number, tmpsq: number): number {
  for (let i = 0; i < d.wh; i++) {
    const sq = d.order[i];
    if (d.own[sq] !== -1) continue;
    if ((d.sizes[j] === 1 && tmpsq >= 0) || canJoin(d, sq, j)) return sq;
  }
  return -1;
}

/** Backtracks the trail from omino `j`, which takes `sq`, moving squares
 * between ominoes, finally growing the starting omino by one. */
function shiftAlong(d: Divvy, sq: number, j: number): void {
  const { tmp, own } = d;
  let i = sq;
  let at = j;
  while (true) {
    own[i] = at;
    if (tmp[2 * at] === -2) break;
    i = tmp[2 * at + 1];
    at = tmp[2 * at];
  }
  d.sizes[at]++;
}

/** Queues the unvisited ominoes `j` could expand into by poaching a removable
 * square; returns the new queue tail. */
function queuePoachers(d: Divvy, j: number, qtail: number): number {
  const { tmp, own, queue } = d;
  let tail = qtail;
  for (let i = 0; i < d.wh; i++) {
    const sq = d.order[i];
    const nj = own[sq];
    if (nj < 0 || tmp[2 * nj] !== -1 || !d.removable[sq]) continue;
    if (!canJoin(d, sq, j)) continue;
    queue[tail++] = nj;
    tmp[2 * nj] = j;
    tmp[2 * nj + 1] = sq;
  }
  return tail;
}

const MAX_DIVVY_ATTEMPTS = 10000;

/**
 * Partition a `w × h` rectangle into size-`k` connected ominoes, retrying
 * failed attempts as upstream does, capped so a divergence fails loudly instead
 * of hanging (docs/solver-and-generator.md § "Every retry loop is bounded").
 */
export function divvyRectangle(w: number, h: number, k: number, rng: RandomState): Dsf {
  for (let attempt = 0; attempt < MAX_DIVVY_ATTEMPTS; attempt++) {
    const ret = divvyRectangleAttempt(w, h, k, rng);
    if (ret) return ret;
  }
  throw new RetryLimitExceeded("divvyRectangle: a partition", MAX_DIVVY_ATTEMPTS);
}
