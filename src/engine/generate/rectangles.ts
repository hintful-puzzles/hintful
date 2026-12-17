/**
 * Divide a grid into rectangles at random (upstream rect.c's
 * `new_game_desc`, its steps before the numbers):
 *
 *  1. Build a *base* grid at `size / (1 + stretch)` by repeatedly picking a
 *     random uncovered square and a random rectangle covering it
 *     (`enumRects` + `placeRect`), leaving occasional singletons.
 *  2. Remove each singleton by extending a neighbor (or, in the four-2×2 case,
 *     dropping a 3×3 over it).
 *  3. Stretch the base grid to full size in two passes — expand rows,
 *     transpose, expand rows again, transpose back — distributing the extra
 *     rows randomly.
 *
 * The grid holds, per cell, the flat top-left index of the rectangle covering
 * it (`y*w + x`), or `-1` (empty) / `-2` (known singleton) during
 * construction.
 */

import type { Rect } from "../contract/types.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/**
 * Count (when `pick` is undefined) or select the `pick`-th of the possible
 * rectangles covering `(sx, sy)` in the current base grid. Upstream
 * `enum_rects`. `scratch` is a reused `2*w` buffer (top rows, then bottom rows).
 */
function enumRects(
  w: number,
  h: number,
  grid: Int32Array,
  { x: sx, y: sy }: { readonly x: number; readonly y: number },
  scratch: Int32Array,
  pick?: number,
): number | Rect {
  const top = scratch.subarray(0, w);
  const bottom = scratch.subarray(w);
  boundRects(w, h, grid, { x: sx, y: sy }, top, bottom);
  const area = Math.min(
    placeableArea(w, sx, top, bottom),
    Math.max(2, Math.floor((w * h) / 6)),
  );

  // Rectangles spanning the whole grid are boring; bound rw/rh below full size.
  let mw = w - 1;
  if (mw < 3) mw++;
  let mh = h - 1;
  if (mh < 3) mh++;

  let index = 0;
  for (let rw = 1; rw <= mw; rw++)
    for (let rh = 1; rh <= mh; rh++) {
      if (rw * rh > area) continue;
      if (rw * rh === 1) continue;
      for (let x = Math.max(sx - rw + 1, 0); x <= Math.min(sx, w - rw); x++)
        for (let y = Math.max(sy - rh + 1, 0); y <= Math.min(sy, h - rh); y++) {
          if (!fits(top, bottom, x, y, rw, rh)) continue;
          if (pick !== undefined && index === pick) return { x, y, w: rw, h: rh };
          index++;
        }
    }
  return index;
}

/** Fill `top` and `bottom` with the region within which any rectangle
 * containing `(sx, sy)` must fall: each column's highest and lowest row it
 * may reach. */
function boundRects(
  w: number,
  h: number,
  grid: Int32Array,
  { x: sx, y: sy }: { readonly x: number; readonly y: number },
  top: Int32Array,
  bottom: Int32Array,
): void {
  for (let dy = -1; dy <= 1; dy += 2) {
    const bound = dy === -1 ? top : bottom;
    for (let dx = -1; dx <= 1; dx += 2) {
      for (let x = sx; x >= 0 && x < w; x += dx) {
        bound[x] = -2 * h * dy;
        for (let y = sy; y >= 0 && y < h; y += dy) {
          if (grid[y * w + x] === -1 && (x === sx || dy * y <= dy * bound[x - dx])) {
            bound[x] = y;
          } else break;
        }
      }
    }
  }
}

/** The area of the largest rectangle actually placeable in the region, to
 * bound the enumeration. */
function placeableArea(
  w: number,
  sx: number,
  top: Int32Array,
  bottom: Int32Array,
): number {
  let most = 0;
  for (let x = 0; x < w; x++) {
    const rh = bottom[x] - top[x] + 1;
    if (rh <= 0) continue;
    const dx = x > sx ? -1 : 1;
    let x2 = x;
    for (; x2 >= 0 && x2 < w; x2 += dx)
      if (bottom[x2] < bottom[x] || top[x2] > top[x]) break;
    const rw = Math.abs(x2 - x);
    if (most < rw * rh) most = rw * rh;
  }
  return most;
}

/** Whether the `rw` by `rh` rectangle at `(x, y)` lies in the region. */
function fits(
  top: Int32Array,
  bottom: Int32Array,
  x: number,
  y: number,
  rw: number,
  rh: number,
): boolean {
  return (
    top[x] <= y &&
    top[x + rw - 1] <= y &&
    bottom[x] >= y + rh - 1 &&
    bottom[x + rw - 1] >= y + rh - 1
  );
}

function placeRect(w: number, grid: Int32Array, r: Rect): void {
  const idx = r.y * w + r.x;
  for (let x = r.x; x < r.x + r.w; x++)
    for (let y = r.y; y < r.y + r.h; y++) grid[y * w + x] = idx;
}

/** The rectangle covering `(x, y)` in a grid of top-left indices. */
export function findRect(
  w: number,
  h: number,
  grid: Int32Array,
  x: number,
  y: number,
): Rect {
  const idx = grid[y * w + x];
  if (idx < 0) return { x, y, w: 1, h: 1 };
  const ty = Math.floor(idx / w);
  const tx = idx % w;
  let rw = 1;
  while (tx + rw < w && grid[ty * w + (tx + rw)] === idx) rw++;
  let rh = 1;
  while (ty + rh < h && grid[(ty + rh) * w + tx] === idx) rh++;
  return { x: tx, y: ty, w: rw, h: rh };
}

/**
 * A division of the `w × h` grid into rectangles, each cell the flat index
 * of its rectangle's top-left square. `stretch` is upstream's expansion
 * factor, a C `float`: the base grid is `size / (1 + stretch)` a side.
 */
export function rectangleDivision(
  w: number,
  h: number,
  stretch: number,
  rs: RandomState,
): Int32Array {
  let pw = w;
  let ph = h;
  // Base-grid dimensions. C computes `(float)size / (1.0F + expandfactor)` in
  // single precision then casts to int, so round through `Math.fround`.
  const denom = Math.fround(1 + Math.fround(stretch));
  // Two squares a side at least, or the one a strip has: upstream leaves a
  // strip's at none when there is an expansion factor, and never returns.
  let p2w = Math.max(Math.trunc(Math.fround(pw / denom)), Math.min(pw, 2));
  let p2h = Math.max(Math.trunc(Math.fround(ph / denom)), Math.min(ph, 2));

  let grid = placeRandomRects(p2w, p2h, rs);
  removeSingletons(p2w, p2h, grid, rs);

  // Extend to the full size: expand rows, transpose, expand rows, transpose.
  for (let i = 0; i < 2; i++) {
    const grid2 = expandRows(grid, p2w, p2h, ph, rs);
    grid = transposed(grid2, p2w, ph);
    [p2w, p2h] = [ph, p2w];
    [pw, ph] = [ph, pw];
  }
  return grid;
}

/** A `w × h` base grid covered by random rectangles, placed until it is
 * full, with a singleton (-2) where no rectangle fits. */
function placeRandomRects(w: number, h: number, rs: RandomState): Int32Array {
  const grid = new Int32Array(w * h).fill(-1);
  const scratch = new Int32Array(2 * w);
  let nsquares = w * h;
  while (nsquares > 0) {
    // The `square`-th uncovered square, counting row-major.
    let square = randomUpto(rs, nsquares);
    let i = 0;
    while (grid[i] !== -1 || square-- > 0) i++;
    const x = i % w;
    const y = Math.floor(i / w);
    const n = enumRects(w, h, grid, { x, y }, scratch) as number;
    if (!n) {
      grid[i] = -2;
      nsquares--;
    } else {
      const pick = randomUpto(rs, n);
      const r = enumRects(w, h, grid, { x, y }, scratch, pick) as Rect;
      placeRect(w, grid, r);
      nsquares -= r.w * r.h;
    }
  }
  return grid;
}

/** Merges each singleton into a neighbor, which gives up the row or column
 * the singleton extends (r2), keeping the rest (r1). */
function removeSingletons(
  w: number,
  h: number,
  grid: Int32Array,
  rs: RandomState,
): void {
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; y++) {
      if (grid[y * w + x] >= 0) continue;
      const dirs = mergeDirs(w, h, grid, x, y);
      if (dirs.length === 0) {
        // Four size-2 rectangles surround the singleton: replace with a 3×3.
        placeRect(w, grid, { x: x - 1, y: y - 1, w: 3, h: 3 });
        continue;
      }
      const [r1, r2] = merged(w, h, grid, x, y, dirs[randomUpto(rs, dirs.length)]);
      if (r1.h > 0 && r1.w > 0) placeRect(w, grid, r1);
      placeRect(w, grid, r2);
    }
}

/** The neighbors singleton `(x, y)` can extend: right (1), up (2), left (4)
 * and down (8), each one that keeps a rectangle where it gives up a line. */
function mergeDirs(
  w: number,
  h: number,
  grid: Int32Array,
  x: number,
  y: number,
): number[] {
  /** Whether a neighbor spanning the singleton's row (or column) can lose it. */
  const across = (r: Rect): boolean =>
    (r.w * r.h > 2 && (r.y === y || r.y + r.h - 1 === y)) || r.h === 1;
  const along = (r: Rect): boolean =>
    (r.w * r.h > 2 && (r.x === x || r.x + r.w - 1 === x)) || r.w === 1;
  const dirs: number[] = [];
  if (x < w - 1 && across(findRect(w, h, grid, x + 1, y))) dirs.push(1);
  if (y > 0 && along(findRect(w, h, grid, x, y - 1))) dirs.push(2);
  if (x > 0 && across(findRect(w, h, grid, x - 1, y))) dirs.push(4);
  if (y < h - 1 && along(findRect(w, h, grid, x, y + 1))) dirs.push(8);
  return dirs;
}

/** The neighbor in `dir` left without the singleton's line (r1), and the
 * line with the singleton (r2). */
function merged(
  w: number,
  h: number,
  grid: Int32Array,
  x: number,
  y: number,
  dir: number,
): [Rect, Rect] {
  if (dir === 1) {
    const r1 = findRect(w, h, grid, x + 1, y);
    const r2 = { x, y, w: 1 + r1.w, h: 1 };
    if (r1.y === y) r1.y++;
    r1.h--;
    return [r1, r2];
  }
  if (dir === 2) {
    const r1 = findRect(w, h, grid, x, y - 1);
    const r2 = { x, y: r1.y, w: 1, h: 1 + r1.h };
    if (r1.x === x) r1.x++;
    r1.w--;
    return [r1, r2];
  }
  if (dir === 4) {
    const r1 = findRect(w, h, grid, x - 1, y);
    const r2 = { x: r1.x, y, w: 1 + r1.w, h: 1 };
    if (r1.y === y) r1.y++;
    r1.h--;
    return [r1, r2];
  }
  const r1 = findRect(w, h, grid, x, y + 1);
  const r2 = { x, y, w: 1, h: 1 + r1.h };
  if (r1.x === x) r1.x++;
  r1.w--;
  return [r1, r2];
}

/** The `w × h` grid stretched to `w × ph`, the extra rows spread at random
 * among its rows. */
function expandRows(
  grid: Int32Array,
  w: number,
  h: number,
  ph: number,
  rs: RandomState,
): Int32Array {
  const grid2 = new Int32Array(w * ph);
  const expand = new Int32Array(Math.max(0, h - 1));
  const where = new Int32Array(w);
  for (let y = h; y < ph; y++) expand[randomUpto(rs, h - 1)]++;

  let y2 = 0;
  let y2last = 0;
  for (let y = 0; y < h; y++) {
    // Copy row y of grid into row y2 of grid2.
    for (let x = 0; x < w; x++) {
      const val = grid[y * w + x];
      const starts =
        Math.floor(val / w) === y &&
        (y2 === 0 || Math.floor(grid2[(y2 - 1) * w + x] / w) < y2last);
      grid2[y2 * w + x] = starts ? y2 * w + (val % w) : grid2[(y2 - 1) * w + x];
    }
    if (++y2 === ph) break;
    y2last = y2;
    edgePlaces(grid, w, y, expand[y], where, rs);
    for (let yy = 0; yy < expand[y]; yy++) {
      for (let x = 0; x < w; x++)
        grid2[y2 * w + x] =
          yy === where[x]
            ? y2 * w + (grid[(y + 1) * w + x] % w)
            : grid2[(y2 - 1) * w + x];
      y2++;
    }
  }
  return grid2;
}

/** Decides where each coincident edge below row `y` goes among the `extra`
 * invented rows: `where[x]`, or -1 where no edge runs. */
function edgePlaces(
  grid: Int32Array,
  w: number,
  y: number,
  extra: number,
  where: Int32Array,
  rs: RandomState,
): void {
  let yx = -1;
  for (let x = 0; x < w; x++) {
    const above = y * w;
    const below = (y + 1) * w;
    if (grid[above + x] === grid[below + x]) yx = -1;
    else if (
      x === 0 ||
      (grid[above + x - 1] !== grid[above + x] &&
        grid[below + x - 1] !== grid[below + x])
    )
      yx = randomUpto(rs, extra + 1);
    // else reuse previous yx
    where[x] = yx;
  }
}

/** The `w × h` grid of top-left indices transposed. */
function transposed(grid2: Int32Array, w: number, h: number): Int32Array {
  const grid = new Int32Array(h * w);
  for (let x = 0; x < h; x++)
    for (let y = 0; y < w; y++) {
      const v = grid2[x * w + y];
      grid[y * h + x] = (v % w) * h + Math.floor(v / w);
    }
  return grid;
}
