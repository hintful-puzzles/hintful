/**
 * Divide a grid into parts each the same turned half a turn about its
 * center (upstream galaxies.c's `generate_pass`, and its keeping of the
 * wiggliest of several passes in `new_game_desc`).
 *
 * The work is on the half grid of `2w + 1` by `2h + 1` points, a square's
 * middle odd both ways, an edge's middle odd one way and a corner even both.
 * Every point is visited once, in a random order. A square, or the two
 * squares either side of an edge, free of every part is added to a part
 * beside it with its image about the part's center, or, where an image is
 * taken, the center moves to the middle of the part's squares and the new
 * ones, where every square then has an image the part may hold. Failing
 * that, a center is put at the point where it is clear of every other
 * center and claimed square, and takes the squares round it.
 */

import { shuffle } from "../board/shuffle.ts";
import type { RandomState } from "../random/index.ts";

/** The passes drawn, the wiggliest kept: upstream's. */
const PASSES = 10;
/** The draws of a pass while it lays fewer than two centers. */
const FEWEST_DRAWS = 20;

/** A pass on the half grid: per point, the center of the part a square is
 * in or -1, and at a center, how many squares its part holds. */
interface Pass {
  readonly sx: number;
  readonly sy: number;
  readonly owner: Int32Array;
  readonly center: Uint8Array;
  readonly count: Int32Array;
}

function blank(w: number, h: number): Pass {
  const sx = 2 * w + 1;
  const sy = 2 * h + 1;
  return {
    sx,
    sy,
    owner: new Int32Array(sx * sy).fill(-1),
    center: new Uint8Array(sx * sy),
    count: new Int32Array(sx * sy),
  };
}

/** Point `(x, y)` turned half a turn about point `p`, or -1 off the grid. */
function opposite(s: Pass, x: number, y: number, p: number): number {
  const ox = 2 * (p % s.sx) - x;
  const oy = 2 * Math.floor(p / s.sx) - y;
  return ox < 0 || oy < 0 || ox >= s.sx || oy >= s.sy ? -1 : oy * s.sx + ox;
}

function assign(s: Pass, t: number, p: number): void {
  if (s.owner[t] >= 0) s.count[s.owner[t]]--;
  s.owner[t] = p;
  s.count[p]++;
}

/** The squares round point `p`: one, two or four. */
function squaresAt(s: Pass, p: number): number[] {
  const x = p % s.sx;
  const y = Math.floor(p / s.sx);
  const xs = x % 2 === 1 ? [x] : [x - 1, x + 1];
  const ys = y % 2 === 1 ? [y] : [y - 1, y + 1];
  return xs.flatMap((u) =>
    ys.flatMap((v) =>
      u > 0 && v > 0 && u < s.sx - 1 && v < s.sy - 1 ? [v * s.sx + u] : [],
    ),
  );
}

/** Whether a center fits at point `p`: off the rim, with no other center and
 * no claimed square near it, nearer along an axis it sits between squares
 * on. Upstream's `dot_is_possible`. */
function fits(s: Pass, p: number): boolean {
  const x = p % s.sx;
  const y = Math.floor(p / s.sx);
  if (x === 0 || y === 0 || x === s.sx - 1 || y === s.sy - 1) return false;
  const bx = x % 2 === 1 ? 1 : 2;
  const by = y % 2 === 1 ? 1 : 2;
  for (let dx = -bx; dx <= bx; dx++)
    for (let dy = -by; dy <= by; dy++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= s.sx || ny >= s.sy) continue;
      const q = ny * s.sx + nx;
      if (s.owner[q] >= 0) return false;
      if ((dx !== 0 || dy !== 0) && s.center[q] === 1) return false;
      // An edge of the rim is set from the start, and no other is.
      const rim = nx === 0 || ny === 0 || nx === s.sx - 1 || ny === s.sy - 1;
      if (Math.abs(dx) < bx && Math.abs(dy) < by && rim && (nx + ny) % 2 === 1)
        return false;
    }
  return true;
}

/** Whether every square of the part about `from` has an image about `to`
 * that is free or the part's own. */
function movable(s: Pass, from: number, to: number): boolean {
  for (let y = 1; y < s.sy - 1; y += 2)
    for (let x = 1; x < s.sx - 1; x += 2) {
      if (s.owner[y * s.sx + x] !== from) continue;
      const o = opposite(s, x, y, to);
      if (o < 0 || (s.owner[o] >= 0 && s.owner[o] !== from)) return false;
    }
  return true;
}

/** Grow the part about center `p` over the squares `add`, each with its
 * image; or, where an image is taken, move the center to the middle of the
 * part's squares and the new ones. Upstream's `dot_expand_or_move`; changes
 * `s` only where it succeeds. */
function growOrMove(s: Pass, p: number, add: readonly number[]): boolean {
  const images = add.map((t) => opposite(s, t % s.sx, Math.floor(t / s.sx), p));
  if (images.every((o) => o >= 0 && s.owner[o] < 0)) {
    for (const [i, t] of add.entries()) {
      assign(s, t, p);
      assign(s, images[i], p);
    }
    return true;
  }
  const total = s.count[p] + add.length;
  let cx = (p % s.sx) * s.count[p];
  let cy = Math.floor(p / s.sx) * s.count[p];
  for (const t of add) {
    cx += t % s.sx;
    cy += Math.floor(t / s.sx);
  }
  if (cx % total !== 0 || cy % total !== 0) return false;
  cx /= total;
  cy /= total;
  if (cx <= 0 || cy <= 0 || cx >= s.sx - 1 || cy >= s.sy - 1) return false;
  const to = cy * s.sx + cx;
  // Onto another center the two parts would merge, its count lost.
  if (to !== p && s.center[to] === 1) return false;
  if (!movable(s, p, to)) return false;
  for (const t of add) {
    const o = opposite(s, t % s.sx, Math.floor(t / s.sx), to);
    if (o < 0 || (s.owner[o] >= 0 && s.owner[o] !== p)) return false;
  }
  for (const t of add) assign(s, t, p);
  s.center[p] = 0;
  s.center[to] = 1;
  for (let y = 1; y < s.sy - 1; y += 2)
    for (let x = 1; x < s.sx - 1; x += 2) {
      const t = y * s.sx + x;
      if (s.owner[t] !== p) continue;
      assign(s, t, to);
      assign(s, opposite(s, x, y, to), to);
    }
  return true;
}

/** Grow a part beside the free squares from `(x1, y1)` to `(x2, y2)`, one or
 * the two either side of an edge, over them. Upstream's
 * `generate_try_block`. */
function tryBlock(
  s: Pass,
  rs: RandomState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  const inside = (x: number, y: number) =>
    x > 0 && y > 0 && x < s.sx - 1 && y < s.sy - 1;
  if (!inside(x1, y1) || !inside(x2, y2)) return false;
  const w = (s.sx - 1) / 2;
  const h = (s.sy - 1) / 2;
  const largest = Math.floor(Math.sqrt(w * h)) * 2;
  const add: number[] = [];
  for (let x = x1; x <= x2; x += 2)
    for (let y = y1; y <= y2; y += 2) {
      if (s.owner[y * s.sx + x] >= 0) return false;
      add.push(y * s.sx + x);
    }
  const beside: number[] = [];
  const push = (x: number, y: number) => {
    if (inside(x, y)) beside.push(y * s.sx + x);
  };
  for (let x = x1; x <= x2; x += 2) {
    push(x, y1 - 2);
    push(x, y2 + 2);
  }
  for (let y = y1; y <= y2; y += 2) {
    push(x1 - 2, y);
    push(x2 + 2, y);
  }
  shuffle(beside, rs);
  for (const b of beside) {
    const p = s.owner[b];
    if (p < 0 || s.count[p] >= largest) continue;
    if (growOrMove(s, p, add)) return true;
  }
  return false;
}

/** One pass over every point in a random order. */
function pass(s: Pass, rs: RandomState): void {
  const order = Array.from({ length: s.sx * s.sy }, (_, i) => i);
  shuffle(order, rs);
  for (const [k, p] of order.entries()) {
    const x = p % s.sx;
    const y = Math.floor(p / s.sx);
    const square = x % 2 === 1 && y % 2 === 1;
    const edge = x % 2 !== y % 2;
    const [x1, x2] = edge && x % 2 === 0 ? [x - 1, x + 1] : [x, x];
    const [y1, y2] = edge && y % 2 === 0 ? [y - 1, y + 1] : [y, y];
    if ((square || edge) && tryBlock(s, rs, x1, y1, x2, y2)) continue;
    if (edge && k % 2 === 1) continue;
    if (!fits(s, p)) continue;
    s.center[p] = 1;
    s.count[p] = 0;
    // A new center takes the free squares round it, each with its image.
    for (const t of squaresAt(s, p)) {
      if (s.owner[t] >= 0) continue;
      const o = opposite(s, t % s.sx, Math.floor(t / s.sx), p);
      if (o < 0 || s.owner[o] >= 0) continue;
      assign(s, t, p);
      assign(s, o, p);
    }
  }
}

/** How many square corners of the division turn in: a square two of whose
 * neighbors at right angles are in one other part. Upstream's
 * `measure_wiggliness`, which leaves out the last row. */
function wiggliness(part: Int32Array, w: number, h: number): number {
  let n = 0;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w; x++)
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const [x1, y1, x2, y2] = [x + dx, y + dy, x - dy, y + dx];
        if (x1 < 0 || y1 < 0 || x1 >= w || y1 >= h) continue;
        if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
        const a = part[y1 * w + x1];
        if (a === part[y2 * w + x2] && a !== part[y * w + x]) n++;
      }
  return n;
}

/** Each square's part, by its center's point on the half grid of the pass,
 * or `null` where a square was left in none. */
function partsOf(s: Pass, w: number, h: number): Int32Array | null {
  const part = new Int32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = s.owner[(2 * y + 1) * s.sx + 2 * x + 1];
      if (p < 0) return null;
      part[y * w + x] = p;
    }
  return part;
}

/** Whether each part is joined edge to edge: a center moved may leave the
 * squares it took first apart from their images. */
function joined(part: Int32Array, w: number, h: number): boolean {
  const seen = new Uint8Array(w * h);
  const parts = new Set<number>();
  for (let c = 0; c < w * h; c++) {
    if (seen[c] === 1) continue;
    if (parts.has(part[c])) return false;
    parts.add(part[c]);
    const stack = [c];
    seen[c] = 1;
    while (stack.length > 0) {
      const d = stack.pop() ?? 0;
      const x = d % w;
      const y = Math.floor(d / w);
      for (const [u, v] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        const e = v * w + u;
        if (u < 0 || v < 0 || u >= w || v >= h || seen[e] === 1) continue;
        if (part[e] !== part[d]) continue;
        seen[e] = 1;
        stack.push(e);
      }
    }
  }
  return true;
}

/**
 * The grid of `w` by `h` squares divided into parts each the same turned
 * half a turn about its center, the wiggliest of {@link PASSES} passes: per
 * square, its part's center on the half grid of `2w - 1` by `2h - 1` points
 * between the rim, in reading order. `null` where the pass kept leaves a
 * square in no part, or a part in pieces, which the deal draws again.
 */
export function symmetricDivision(
  w: number,
  h: number,
  rs: RandomState,
): Int32Array | null {
  let best: Pass | null = null;
  let most = -1;
  for (let i = 0; i < PASSES; i++) {
    let s = blank(w, h);
    // At least two parts, since one is no puzzle; a small grid may give up.
    for (let draw = 0; draw < FEWEST_DRAWS; draw++) {
      s = blank(w, h);
      pass(s, rs);
      if (s.center.reduce((n, v) => n + v, 0) >= 2) break;
    }
    const part = partsOf(s, w, h);
    const wig = part === null ? 0 : wiggliness(part, w, h);
    if (wig > most) {
      most = wig;
      best = s;
    }
  }
  if (best === null) return null;
  const part = partsOf(best, w, h);
  if (part === null || !joined(part, w, h)) return null;
  // The center's point between the rim: the half grid less its border.
  const { sx } = best;
  const across = 2 * w - 1;
  return part.map((p) => (Math.floor(p / sx) - 1) * across + (p % sx) - 1);
}
