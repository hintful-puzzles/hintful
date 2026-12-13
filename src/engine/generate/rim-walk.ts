/**
 * A track from one side of a board to another: a random walk from the left edge
 * to the bottom edge through every row and column, after upstream tracks.c.
 * Where asked, it is bent until the numbers of squares it holds in each line
 * show no 1 where one says little.
 */

import { shuffle } from "../board/shuffle.ts";
import { D, dirX, dirY, L, R, U } from "../board/square-edges.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

const DIRS = [U, D, L, R] as const; // upstream dirs_const order

/**
 * A track while it is being laid: the squares it is on, how many of them each
 * row and column holds, and whether a square is one it could still finish from.
 */
class Coverage {
  /** Track squares in each column, then in each row: the clue numbers. */
  readonly lines: Int32Array;
  private readonly used: Uint8Array;
  /** Rows and columns with no track yet. */
  private bare: number;
  // Flood-fill scratch, stamped per fill so that nothing is cleared between.
  private readonly seen: Int32Array;
  private readonly lineSeen: Int32Array;
  private readonly stack: Int32Array;
  private stamp = 0;

  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.lines = new Int32Array(w + h);
    this.used = new Uint8Array(w * h);
    this.bare = w + h;
    this.seen = new Int32Array(w * h);
    this.lineSeen = new Int32Array(w + h);
    this.stack = new Int32Array(w * h);
  }

  reset(): void {
    this.lines.fill(0);
    this.used.fill(0);
    this.bare = this.lines.length;
  }

  /** Every row and column has track, so the walk may leave. */
  get complete(): boolean {
    return this.bare === 0;
  }

  /** Whether (x, y) is a square of the board with no track on it. */
  free(x: number, y: number): boolean {
    return (
      x >= 0 && x < this.w && y >= 0 && y < this.h && this.used[y * this.w + x] === 0
    );
  }

  enter(x: number, y: number): void {
    this.used[y * this.w + x] = 1;
    if (this.lines[x]++ === 0) this.bare--;
    if (this.lines[this.w + y]++ === 0) this.bare--;
  }

  /**
   * Whether the free squares joined to (x, y), with it, touch the bottom row
   * and every row and column still bare. A walk that steps where they do not
   * can never finish. One that steps where they do may still fail, since one
   * path cannot always take in everything it can reach, and is started again.
   */
  canFinishFrom(x: number, y: number): boolean {
    const lines = this.lines;
    const seen = this.seen;
    const lineSeen = this.lineSeen;
    const stack = this.stack;
    const { w, h } = this;
    const stamp = ++this.stamp;
    let need = this.bare;
    let bottom = false;
    let top = 0;
    const visit = (vx: number, vy: number): void => {
      seen[vy * w + vx] = stamp;
      stack[top++] = vy * w + vx;
      if (vy === h - 1) bottom = true;
      for (const line of [vx, w + vy]) {
        if (lineSeen[line] === stamp) continue;
        lineSeen[line] = stamp;
        if (lines[line] === 0) need--;
      }
    };
    visit(x, y);
    while (top > 0 && !(bottom && need === 0)) {
      const i = stack[--top];
      const cx = i % w;
      const cy = (i - cx) / w;
      for (const d of DIRS) {
        const nx = cx + dirX(d);
        const ny = cy + dirY(d);
        if (!this.free(nx, ny) || seen[ny * w + nx] === stamp) continue;
        visit(nx, ny);
      }
    }
    return bottom && need === 0;
  }
}

/**
 * A random walk from the left edge to the bottom edge through every row and
 * column, as the squares it passes in order, or `null` where it had nowhere to
 * go. It may not leave while a row or column is bare, and never steps where it
 * could no longer finish.
 *
 * Upstream walks freely and throws away every walk that left a line bare. Its
 * walk is about 25 squares long whatever the board's size, so that kept one
 * walk in 13 at 8x8, one in 2,000 at 30x30 and one in 100,000 at 60x8
 * (measured 2026-10-09). This one keeps about two in three at every square
 * size from 5x5 to 50x50, and its track fills more of a large board.
 */
function walk(cover: Coverage, rs: RandomState): number[] | null {
  const { w, h } = cover;
  const dirs = [...DIRS];
  const path: number[] = [];
  cover.reset();
  let x = 0;
  let y = randomUpto(rs, h);
  step: for (;;) {
    cover.enter(x, y);
    path.push(y * w + x);
    shuffle(dirs, rs);
    for (const d of dirs) {
      const nx = x + dirX(d);
      const ny = y + dirY(d);
      if (ny === h) {
        if (cover.complete) return path;
        continue;
      }
      if (!cover.free(nx, ny) || !cover.canFinishFrom(nx, ny)) continue;
      x = nx;
      y = ny;
      continue step;
    }
    return null;
  }
}

/**
 * Where a spread walk forbids a clue of 1 among `lines`: on the entrance's
 * column, on the exit's row, and next to another in the list. The answer is
 * the first of two lines that lie side by side on the board and include it,
 * or -1 where nothing is forbidden.
 */
function forbiddenOne(lines: Int32Array, w: number): number {
  const last = lines.length - 1;
  if (lines[0] === 1) return 0;
  if (lines[last] === 1) return last - 1;
  for (let i = 1; i <= last; i++) {
    if (lines[i] !== 1 || lines[i - 1] !== 1) continue;
    // The last column and the first row are neighbors in the list alone.
    return i === w ? w - 2 : i - 1;
  }
  return -1;
}

/**
 * Bend the track until it shows no clue of 1 a spread walk forbids, or
 * answer false where a bend has no room.
 *
 * A line with one track square is crossed by one straight step, which also
 * crosses the line beside it. Taking that step round three sides of a square,
 * through the row or column next to it, gives each of the two lines a second
 * track square and the one it detours through two more, so it can make no new
 * 1. Upstream throws the track away instead, which keeps three in five at
 * 12x12, one in fourteen at 60x8 and none in 144 at 200x8 (2026-10-09).
 */
function spreadOnes(cover: Coverage, path: number[], rs: RandomState): boolean {
  const { w } = cover;
  const signs = [-1, 1];
  for (;;) {
    const first = forbiddenOne(cover.lines, w);
    if (first < 0) return true;
    const rows = first >= w;
    const lineOf = (cell: number): number =>
      rows ? w + Math.floor(cell / w) : cell % w;
    const k = path.findIndex(
      (cell, n) =>
        n + 1 < path.length &&
        Math.min(lineOf(cell), lineOf(path[n + 1])) === first &&
        Math.max(lineOf(cell), lineOf(path[n + 1])) === first + 1,
    );
    if (k < 0) return false;
    // Two rows are crossed by a vertical step, which bends sideways.
    const dx = rows ? 1 : 0;
    const dy = rows ? 0 : 1;
    const ends = [path[k], path[k + 1]].map((cell) => ({
      x: cell % w,
      y: Math.floor(cell / w),
    }));
    shuffle(signs, rs);
    const sign = signs.find((s) =>
      ends.every((e) => cover.free(e.x + s * dx, e.y + s * dy)),
    );
    if (sign === undefined) return false;
    const detour = ends.map((e) => ({ x: e.x + sign * dx, y: e.y + sign * dy }));
    for (const e of detour) cover.enter(e.x, e.y);
    path.splice(k + 1, 0, ...detour.map((e) => e.y * w + e.x));
  }
}

/** A walk: the squares it passes in order, as `y * w + x`, from the left
 * edge to the bottom edge. */
export interface RimWalk {
  readonly path: readonly number[];
  /** How many of the squares each column, then each row, holds. */
  readonly lines: Int32Array;
}

/**
 * A walk across a `w` by `h` board through every row and column. With
 * `spread`, no number of squares in the columns then the rows, read as one
 * list, is 1 at either end of the list or beside another 1.
 */
export function rimWalk(
  w: number,
  h: number,
  rs: RandomState,
  spread: boolean,
): RimWalk {
  const cover = new Coverage(w, h);
  const attempt = retryLimit("rim walk");
  for (;;) {
    attempt();
    const path = walk(cover, rs);
    if (path === null) continue;
    if (spread && !spreadOnes(cover, path, rs)) continue;
    return { path, lines: cover.lines };
  }
}
