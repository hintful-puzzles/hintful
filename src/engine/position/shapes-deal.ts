/** A board of pieces on cells whose start is dealt as a shape (squares and
 * the holes a piece may be missing from) or grown by jumps played backward
 * from one piece, as peg solitaire's boards are. */

import { SortedMultiset } from "../board/sorted-multiset.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { StartKind } from "./start.ts";

/** A shape the deal fills: every square holds a piece but one, which is one
 * of the `holes` of a class, the class picked first and then the hole. */
export interface Squares {
  squares(sp: GridSpace): readonly number[];
  readonly holes: readonly ((sp: GridSpace) => readonly number[])[];
}

/** A board grown from the `seed` squares' piece by playing the jump of
 * `reverse` backward, dealt again until it `spans` the four edges, as the
 * description says. */
export interface Grown {
  seed(sp: GridSpace): readonly number[];
  readonly spans: boolean;
}

/** The start a deal shapes, under the ruleset `by` gives: the board of each
 * choice, in their order. */
export interface Shapes extends Shaped {
  readonly by: string;
  readonly boards: readonly (Squares | Grown)[];
}

/** How a shaped deal values the cells of its layer. */
export interface Values {
  readonly piece: number;
  readonly hole: number;
  readonly off: number;
}

/** The start a deal shapes: the cells of layer `shaped`, valued so, and no
 * other layer. */
export interface Shaped extends Values {
  readonly shaped: string;
}

/** A jump undone: the piece on `at` returns to `at + 2d`, and the piece it
 * took is put between. */
interface Undo {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  /** How many squares the undoing adds to the board: 0, 1 or 2. */
  readonly cost: number;
}

/** Cheapest first, then by position and direction. The pick is by index into
 * this order, so it decides which board a seed makes. */
const byCost = (a: Undo, b: Undo): number =>
  a.cost - b.cost || a.y - b.y || a.x - b.x || a.dy - b.dy || a.dx - b.dx;

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** The squares of `board` as a shape: pieces, holes and off cells. */
function shapedStart(
  { piece, hole, off }: Values,
  board: Squares,
  sp: GridSpace,
  rng: RandomState,
): Int32Array {
  const grid = new Int32Array(sp.w * sp.h).fill(off);
  for (const c of board.squares(sp)) grid[c] = piece;
  // A pick among one is no draw.
  const pick = <T>(of: readonly T[]): T =>
    of[of.length === 1 ? 0 : randomUpto(rng, of.length)];
  grid[pick(pick(board.holes.map((of) => of(sp))))] = hole;
  return grid;
}

/** The layer of the board `start` deals under the ruleset's choice `choice`. */
export function shapesStart(
  start: Shapes,
  choice: number,
  sp: GridSpace,
  rng: RandomState,
): Int32Array {
  const board = start.boards[choice];
  return "squares" in board
    ? shapedStart(start, board, sp, rng)
    : grownStart(start, board, sp, rng);
}

/**
 * The board of `grown`, built backward: from the seed, each time one of the
 * cheapest jumps is undone, the cost being the squares it adds to the board,
 * and those that add two only in the first half of as many moves as there are
 * cells. Dealt again until it `spans`, the board touching all four edges.
 * Upstream pegs.c's `pegs_generate`.
 */
function grownStart(
  { piece, hole, off }: Values,
  { seed, spans }: Grown,
  sp: GridSpace,
  rng: RandomState,
): Int32Array {
  const { w, h } = sp;
  const grid = new Int32Array(w * h);
  const attempt = retryLimit("position: a board of jumps undone that spans its edges");
  for (;;) {
    attempt();
    grid.fill(off);
    for (const c of seed(sp)) grid[c] = piece;
    undoJumps(grid, w, h, { piece, hole, off }, rng);
    if (!spans || touchesEdges(grid, w, h, off)) return grid;
  }
}

function touchesEdges(grid: Int32Array, w: number, h: number, off: number): boolean {
  let edges = 0;
  for (let y = 0; y < h; y++) {
    if (grid[y * w] !== off) edges |= 1;
    if (grid[y * w + w - 1] !== off) edges |= 2;
  }
  for (let x = 0; x < w; x++) {
    if (grid[x] !== off) edges |= 4;
    if (grid[(h - 1) * w + x] !== off) edges |= 8;
  }
  return edges === 15;
}

/** Re-evaluate the undoings that involve (x,y), so `moves` holds exactly the
 * legal ones at their current cost. */
function update(
  grid: Int32Array,
  w: number,
  h: number,
  at: number,
  { piece, off }: Values,
  moves: SortedMultiset<Undo>,
): void {
  const x = at % w;
  const y = (at - x) / w;
  for (const [dx, dy] of DIRECTIONS) {
    for (let pos = 0; pos < 3; pos++) {
      const mx = x - pos * dx;
      const my = y - pos * dy;
      if (mx < 0 || mx >= w || my < 0 || my >= h) continue;
      const ex = mx + 2 * dx;
      const ey = my + 2 * dy;
      if (ex < 0 || ex >= w || ey < 0 || ey >= h) continue;
      const v1 = grid[my * w + mx];
      const v2 = grid[(my + dy) * w + (mx + dx)];
      const v3 = grid[ey * w + ex];
      // The set orders by cost first, so an entry is found only by its own
      // cost: probe all three to drop a stale one.
      for (let cost = 0; cost <= 2; cost++) {
        moves.delete({ x: mx, y: my, dx, dy, cost });
      }
      if (v1 === piece && v2 !== piece && v3 !== piece) {
        const cost = (v2 === off ? 1 : 0) + (v3 === off ? 1 : 0);
        moves.add({ x: mx, y: my, dx, dy, cost });
      }
    }
  }
}

function undoJumps(
  grid: Int32Array,
  w: number,
  h: number,
  values: Values,
  rng: RandomState,
): void {
  const { piece, hole } = values;
  const moves = new SortedMultiset<Undo>(byCost);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (grid[y * w + x] === piece) update(grid, w, h, y * w + x, values, moves);

  for (let n = 0; ; n++) {
    // The cheapest on offer, the dearest only early on. The set is cheapest
    // first, and the probe sorts after every undoing of its cost.
    const dearest = n < (w * h) / 2 ? 2 : 1;
    let last = -1;
    for (let cost = 0; cost <= dearest && last < 0; cost++) {
      last = moves.lastIndexLessThan({ x: 0, y: h + 1, dx: 0, dy: 0, cost });
    }
    if (last < 0) return;
    const m = moves.get(randomUpto(rng, last + 1));
    grid[m.y * w + m.x] = hole;
    grid[(m.y + m.dy) * w + (m.x + m.dx)] = piece;
    grid[(m.y + 2 * m.dy) * w + (m.x + 2 * m.dx)] = piece;
    for (let i = 0; i <= 2; i++)
      update(grid, w, h, (m.y + i * m.dy) * w + m.x + i * m.dx, values, moves);
  }
}

export const shapesKind: StartKind<Shapes> = {
  deal(start, { module, p, sp, rng }) {
    const choice = settingOf(module.play, p, start.by);
    return { position: { [start.shaped]: shapesStart(start, choice, sp, rng) } };
  },
  room: null,
  tiers: null,
  finish: null,
};
