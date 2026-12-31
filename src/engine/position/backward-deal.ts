/** A planning game's start built backward: a board of groups that fall,
 * made by playing its removal in reverse from the empty board. */

import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers } from "./position-runtime.ts";
import { boundsOf, type StartKind } from "./start.ts";

/** The start a deal builds backward: each cell of layer `backward` a color
 * from 1, and each layer of `zero` 0, a count of the board where it is
 * `board`. */
export interface Backward {
  readonly backward: string;
  readonly zero: readonly { readonly layer: string; readonly board: boolean }[];
}

/** The state one backward build works on: the board so far, the candidate it
 * is trying, and the list of insertion points. `tc` is the provisional color a
 * candidate blob holds until it is verified. */
interface Build {
  readonly w: number;
  readonly h: number;
  readonly nc: number;
  readonly tc: number;
  readonly rng: RandomState;
  readonly grid: number[];
  readonly grid2: number[];
  readonly list: number[];
}

/**
 * Upstream samegame.c's `gen_grid`: build a soluble board by playing the game backwards,
 * repeatedly inserting a verified connected two-square blob whose removal
 * reproduces the previous grid, so the intended solution always receives the
 * minimum possible score.
 *
 * The `randomUpto` calls (the blob-color seed, the shuffle-and-consume of the
 * insertion list, the neighbor-excluding color pick, the extension direction)
 * happen in upstream's order. Returns the grid as a flat color array.
 */
function backwardGrid(w: number, h: number, nc: number, rng: RandomState): number[] {
  const wh = w * h;
  const b: Build = {
    w,
    h,
    nc,
    tc: nc + 1,
    rng,
    grid: new Array<number>(wh).fill(0),
    grid2: new Array<number>(wh).fill(0),
    list: new Array<number>(wh + w).fill(0),
  };
  const attempt = retryLimit("position: a board built backward with every cell filled");
  for (;;) {
    attempt();
    seedBlob(b);
    while (insertBlob(b, insertionPoints(b)));
    // Retry the whole board if any cell stayed empty.
    if (!b.grid.includes(0)) return b.grid;
  }
}

/** Empty the board and start it with two or three squares (the parity of
 * w*h) of a random color along the bottom. */
function seedBlob({ w, h, nc, rng, grid }: Build): void {
  grid.fill(0);
  const j = 2 + ((w * h) % 2);
  const c = 1 + randomUpto(rng, nc);
  if (j <= w) {
    for (let i = 0; i < j; i++) grid[(h - 1) * w + i] = c;
  } else {
    // Only reachable for w === 1 (j up to 3); place vertically.
    for (let i = 0; i < j; i++) grid[(h - 1 - i) * w] = c;
  }
}

/** Fill `list` with the insertion points, and return how many: within a
 * column encoded `y*w+x`, and a new column encoded `h*w+x`. */
function insertionPoints({ w, h, grid, list }: Build): number {
  const wh = w * h;
  let n = 0;
  if (grid[wh - 1] === 0) {
    for (let i = 0; i < w; i++) {
      list[n++] = wh + i;
      if (grid[(h - 1) * w + i] === 0) break;
    }
  }
  for (let i = 0; i < w; i++) {
    if (grid[(h - 1) * w + i] === 0) break; // no more columns
    if (grid[i] !== 0) continue; // this column is full
    for (let jj = h - 1; jj >= 0; jj--) {
      list[n++] = jj * w + i;
      if (grid[jj * w + i] === 0) break; // this column is exhausted
    }
  }
  return n;
}

/** Try the first `n` insertion points in random order until one yields a
 * verified inverse move, and report whether one did; on success `grid` holds
 * the board with the blob inserted. */
function insertBlob(b: Build, n: number): boolean {
  const { w, h, tc, rng, grid, grid2, list } = b;
  while (n-- > 0) {
    const idx = randomUpto(rng, n + 1);
    const pos = list[idx];
    list[idx] = list[n];

    const x = pos % w;
    const y = openSquare(b, pos);
    const c = freshColor(b, x, y);
    if (c === null) continue; // no color will go here
    // Place the new square provisionally as the sentinel color `tc`.
    grid2[y * w + x] = tc;

    const dirs = extensionDirs(b, x, y, c);
    if (dirs.length === 0) continue;
    const dir = dirs[randomUpto(rng, dirs.length)];
    // Insert the blob's second square within column (x+dir).
    for (let i = 0; i + 1 <= y; i++)
      grid2[i * w + x + dir] = grid2[(i + 1) * w + x + dir];
    grid2[y * w + x + dir] = tc;

    if (strandsOddSubarea(b)) continue; // try a different placement
    const fillstart = inverseStart(b, c);
    // Upstream asserts this never happens; its NDEBUG build skips the
    // placement and hopes the next one avoids the fault. So does this.
    if (fillstart === null) continue;
    floodBlob(b, fillstart, c);
    for (let i = 0; i < w * h; i++) grid[i] = grid2[i];
    return true;
  }
  return false;
}

/** Copy `grid` to `grid2` with an empty square opened at insertion point
 * `pos`, and return the square's row. A new column is opened at x by
 * shifting the columns right of it rightward; the square then goes into
 * column x by shifting the column above it up by one. */
function openSquare({ w, h, grid, grid2 }: Build, pos: number): number {
  const x = pos % w;
  let y = Math.floor(pos / w);
  for (let i = 0; i < w * h; i++) grid2[i] = grid[i];
  if (y === h) {
    for (let i = w - 1; i > x; i--)
      for (let jj = 0; jj < h; jj++) grid2[jj * w + i] = grid2[jj * w + (i - 1)];
    for (let jj = 0; jj < h; jj++) grid2[jj * w + x] = 0;
    y--;
  }
  for (let i = 0; i + 1 <= y; i++) grid2[i * w + x] = grid2[(i + 1) * w + x];
  return y;
}

/** A random color distinct from every neighbor of (x,y) in `grid2`, or null
 * where the neighbors use every color. Skipping the neighbors' colors needs
 * them sorted and deduplicated. */
function freshColor(
  { w, h, nc, rng, grid2 }: Build,
  x: number,
  y: number,
): number | null {
  const neighbors: number[] = [];
  if (x > 0) neighbors.push(grid2[y * w + (x - 1)]);
  if (x + 1 < w) neighbors.push(grid2[y * w + (x + 1)]);
  if (y > 0) neighbors.push(grid2[(y - 1) * w + x]);
  if (y + 1 < h) neighbors.push(grid2[(y + 1) * w + x]);
  const wrongcol = [...new Set(neighbors)]
    .filter((col) => col > 0)
    .sort((a, b) => a - b);
  if (wrongcol.length === nc) return null;
  let c = 1 + randomUpto(rng, nc - wrongcol.length);
  for (const col of wrongcol) {
    if (c >= col) c++;
    else break;
  }
  return c;
}

/** The directions the blob at (x,y) of color `c` can extend in: -1 left, +1
 * right, 0 up. Up is listed twice so a vertical domino is about as likely as
 * a horizontal one (debias). */
function extensionDirs(
  { w, h, grid2 }: Build,
  x: number,
  y: number,
  c: number,
): number[] {
  const sideways = (dx: number): boolean => {
    const nx = x + dx;
    const below = y + 1 >= h ? null : grid2[(y + 1) * w + nx];
    return (
      nx >= 0 &&
      nx < w &&
      grid2[y * w + nx] !== c &&
      grid2[nx] === 0 &&
      below !== c &&
      below !== 0 &&
      (nx + dx < 0 || nx + dx >= w || grid2[y * w + nx + dx] !== c)
    );
  };
  const dirs: number[] = [];
  if (sideways(-1)) dirs.push(-1);
  if (sideways(+1)) dirs.push(+1);
  if (
    y > 0 &&
    grid2[x] === 0 &&
    (x <= 0 || grid2[(y - 1) * w + (x - 1)] !== c) &&
    (x + 1 >= w || grid2[(y - 1) * w + (x + 1)] !== c)
  )
    dirs.push(0, 0);
  return dirs;
}

/** Whether the candidate splits the remaining empty squares into more
 * sub-areas of odd size than can be completed (a spare column can fix one
 * odd sub-area when h is odd). */
function strandsOddSubarea({ w, h, grid2 }: Build): boolean {
  let nerrs = 0;
  let nfix = 0;
  let k = 0; // current subarea size
  for (let i = 0; i < w; i++) {
    if (grid2[(h - 1) * w + i] === 0) {
      if (h % 2) nfix++;
      continue;
    }
    let jj = 0;
    for (; jj < h && grid2[jj * w + i] === 0; jj++);
    if (jj === 0) {
      if (k % 2) nerrs++;
      k = 0;
    } else {
      k += jj;
    }
  }
  if (k % 2) nerrs++;
  return nerrs > nfix;
}

/** Verify the inverse move: removing every `tc` square of `grid2` (and
 * shuffling up) reproduces `grid`, and no `tc` square is next to color `c`.
 * Returns the first `tc` square, or null where the move fails. That the `tc`
 * squares are one region is proved by the flood from it. */
function inverseStart({ w, h, tc, grid, grid2 }: Build, c: number): number | null {
  let fillstart: number | null = null;
  for (let x1 = 0, x2 = 0; x2 < w; x2++) {
    let usedcol = false;
    let y1 = h - 1;
    for (let y2 = h - 1; y2 >= 0; y2--) {
      const k = y2 * w + x2;
      if (grid2[k] === tc) {
        fillstart ??= k;
        if (
          (y2 + 1 < h && grid2[k + w] === c) ||
          (y2 - 1 >= 0 && grid2[k - w] === c) ||
          (x2 + 1 < w && grid2[k + 1] === c) ||
          (x2 - 1 >= 0 && grid2[k - 1] === c)
        )
          return null;
        continue;
      }
      if (grid2[k] === 0) break;
      usedcol = true;
      if (grid2[k] !== grid[y1 * w + x1]) return null;
      y1--;
    }
    if (usedcol) {
      for (; y1 >= 0; y1--) if (grid[y1 * w + x1] !== 0) return null;
      x1++;
    }
  }
  return fillstart;
}

/** Flood the `tc` region of `grid2` from `start` with color `c`. */
function floodBlob({ w, h, tc, grid2 }: Build, start: number, c: number): void {
  const queue: number[] = [start];
  for (let qi = 0; qi < queue.length; qi++) {
    const k = queue[qi];
    const qx = k % w;
    const qy = Math.floor(k / w);
    grid2[k] = c;
    if (qx > 0 && grid2[k - 1] === tc) queue.push(k - 1);
    if (qx + 1 < w && grid2[k + 1] === tc) queue.push(k + 1);
    if (qy > 0 && grid2[k - w] === tc) queue.push(k - w);
    if (qy + 1 < h && grid2[k + w] === tc) queue.push(k + w);
  }
}

/** The start `start` deals on a board of `w` by `h` of `colors` colors: the
 * board built backward in its layer, every other layer 0. */
function backwardStart(
  start: Backward,
  w: number,
  h: number,
  colors: number,
  rng: RandomState,
): Layers {
  const p: Record<string, Int32Array | Float64Array> = {
    [start.backward]: Int32Array.from(backwardGrid(w, h, colors, rng)),
  };
  for (const { layer, board } of start.zero)
    p[layer] = board ? new Float64Array(1) : new Int32Array(w * h);
  return p;
}

export const backwardKind: StartKind<Backward> = {
  deal(start, d) {
    const [, most] = boundsOf(d, start.backward, "built backward");
    return { position: backwardStart(start, d.p.w, d.p.h, most, d.rng) };
  },
  room: null,
  tiers: null,
  finish: null,
};
