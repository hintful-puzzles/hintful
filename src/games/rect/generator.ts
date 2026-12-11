/**
 * Rectangles board generator (`new_game_desc`).
 *
 * The shape, transliterated from upstream:
 *  1. Divide the grid into rectangles (`rectangleDivision`, the engine's).
 *  2. Enumerate the rectangles, and winnow the number placements to a unique
 *     solution with upstream's solver (`winnow.ts`); place one number per
 *     rectangle, and keep the board where the ladder of its tier finishes it.
 *  3. Encode `aux` (the solution edges) and the run-length desc. A Patches
 *     board first names each rectangle's shape on its clue, and then hides
 *     what the board can do without (`stripClues`).
 */

import { shuffle } from "../../engine/board/shuffle.ts";
import { retryLimit } from "../../engine/contract/retry-limit.ts";
import type { Point, Rect } from "../../engine/contract/types.ts";
import { findRect, rectangleDivision } from "../../engine/generate/rectangles.ts";
import type { RandomState } from "../../engine/random/index.ts";
import { randomUpto } from "../../engine/random/index.ts";
import {
  DEALING_BUDGET,
  DIFF_EASY,
  dealUnreasonable,
} from "../../engine/solve/answer-search.ts";
import { firstTwoAnswers, ladderFinishes, searchAnswers } from "./solver.ts";
import {
  DIFF_UNREASONABLE,
  encodeNumbers,
  HIDDEN,
  MODE_PATCHES,
  type RectClues,
  type RectParams,
  SHAPE_ANY,
  shapeOf,
} from "./state.ts";
import { type NumberData, winnowNumbers } from "./winnow.ts";

/**
 * A division of the grid into rectangles, each cell the flat index of its
 * rectangle's top-left square, and each rectangle as the winnowing takes it
 * before its number is placed: every square of it a candidate.
 */
function division(
  params: RectParams,
  rs: RandomState,
): { grid: Int32Array; nd: NumberData[] } {
  const { w, h } = params;
  const grid = rectangleDivision(w, h, params.expandfactor, rs);
  // One number per rectangle, found at its top-left square; every square of
  // the rectangle starts as a candidate position.
  const nd: NumberData[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] !== y * w + x) continue;
      const r = findRect(w, h, grid, x, y);
      const points: Point[] = [];
      for (let j = 0; j < r.h; j++)
        for (let k = 0; k < r.w; k++) points.push({ x: k + r.x, y: j + r.y });
      nd.push({
        area: r.w * r.h,
        // A Patches clue starts out naming its rectangle's shape, which
        // `stripClues` may widen.
        shape: params.mode === MODE_PATCHES ? shapeOf(r.w, r.h) : SHAPE_ANY,
        npoints: r.w * r.h,
        points,
      });
    }
  }
  return { grid, nd };
}

const sameRect = (a: Rect, b: Rect): boolean =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** The solution's edges as Solve replays them: vedge for x≥1 row-major, then
 * hedge for y≥1. */
function auxOf(w: number, h: number, grid: Int32Array): string {
  let aux = "S";
  for (let y = 0; y < h; y++)
    for (let x = 1; x < w; x++)
      aux += grid[y * w + x] !== grid[y * w + (x - 1)] ? "1" : "0";
  for (let y = 1; y < h; y++)
    for (let x = 0; x < w; x++)
      aux += grid[y * w + x] !== grid[(y - 1) * w + x] ? "1" : "0";
  return aux;
}

/**
 * The numbers an Unreasonable deal may move on one draw before it throws the
 * draw away. Nothing says the moves end: one takes an answer away and may
 * make another.
 *
 * Measured 2026-10-10 over those two million searches: a draw took 59 moves
 * at most on 2×12, 43 on every other shape that is dealt, and 124 on 2×11,
 * which is not.
 */
const MAX_NUMBERS_MOVED = 200;

/** An Easy or a Normal board, upstream's only kind made stricter: its numbers
 * placed by the winnowing so that it settles every rectangle, and kept where
 * the ladder's techniques of the tier finish it and the tier below's do not. `null` when
 * this division did not give one. */
function deducedBoard(
  params: RectParams,
  rs: RandomState,
  grid: Int32Array,
  nd: NumberData[],
): { desc: string; aux: string } | null {
  const { w, h } = params;
  // give up and go round again
  if (!winnowNumbers(w, h, nd, rs)) return null;

  const clues = blankClues(w * h);
  for (const { area, shape, npoints, points } of nd) {
    const p = points[randomUpto(rs, npoints)];
    clues.grid[p.y * w + p.x] = area;
    clues.shapes[p.y * w + p.x] = shape;
  }

  // A board the hint could not finish would leave a player it had helped
  // stranded with a refusal that blames the board's difficulty, which these
  // tiers do not excuse. Deal again.
  const finishes = (tier: number) => () => ladderFinishes(w, h, clues, tier);
  if (!finishes(params.diff)()) return null;
  // Each tier strips what the one below left, so a Normal board is an Easy
  // one with more taken. Hiding never makes a board easier.
  if (params.mode === MODE_PATCHES)
    for (let tier = DIFF_EASY; tier <= params.diff; tier++)
      stripClues(rs, clues, finishes(tier));
  if (params.diff > DIFF_EASY && finishes(params.diff - 1)()) return null;
  return { desc: descOf(w * h, clues), aux: auxOf(w, h, grid) };
}

const blankClues = (area: number): RectClues => ({
  grid: new Int32Array(area),
  shapes: new Uint8Array(area),
});

const descOf = (area: number, { grid, shapes }: RectClues): string =>
  encodeNumbers(grid, area, shapes);

/**
 * Take from a Patches board, in place, what its clues say, asking `keeps`
 * after each thing taken and putting back what it refuses: first each clue's
 * size, then each clue's shape, the clues in a random order each time. `keeps`
 * is Easy's or Normal's "the ladder of the tier finishes it", or
 * Unreasonable's "the search proves one answer".
 */
function stripClues(rs: RandomState, clues: RectClues, keeps: () => boolean): void {
  const { grid, shapes } = clues;
  const at: number[] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i]) at.push(i);
  shuffle(at, rs);
  for (const i of at) {
    const size = grid[i];
    grid[i] = HIDDEN;
    if (!keeps()) grid[i] = size;
  }
  shuffle(at, rs);
  for (const i of at) {
    const shape = shapes[i];
    shapes[i] = SHAPE_ANY;
    if (!keeps()) shapes[i] = shape;
  }
}

/**
 * A candidate for an Unreasonable board: each number on a square of its
 * rectangle at random, with none of the winnowing's steering, then moved
 * until the search proves the division the only answer within the dealing
 * budget. `null` when this division did not give one. Most boards mended to
 * one answer are ones the ladder finishes, and those are dealt again.
 *
 * Four draws in five have a second answer as their numbers fall. The search
 * hands that answer over, some number's rectangle in it is not the one dealt,
 * and the number moves to a square of its own rectangle that the other leaves
 * out: the dealt division is still an answer and that one is not. Measured
 * 2026-10-10, a board then takes 100 to 400 draws at every size, where
 * throwing such a draw away took 1,000 at 15×15, 1,400 at 19×19 and 4,000 at
 * 30×30, past what a deal is allowed.
 *
 * It is not an Easy board with its numbers moved. Measured the same day,
 * moving each number about its rectangle while the search still proved one
 * answer took two to four times as long as throwing draws away did.
 *
 * Measured the same day on twelve boards at each menu size: a dealt board
 * needs a median of 3 positions, 6 at 7×7, and 9 at most. No search ran out
 * in two million made on draws of nineteen shapes from 2×9 to 70×70.
 */
function mendedNumbers(
  params: RectParams,
  rs: RandomState,
  nd: NumberData[],
): RectClues | null {
  const { w, h } = params;
  // Each rectangle as dealt, the square its number is on, and the rectangle
  // each square is in.
  const dealt: Rect[] = [];
  const at: number[] = [];
  const within = new Int32Array(w * h);
  const clues = blankClues(w * h);
  const { grid: numbers, shapes } = clues;
  for (const { area, shape, npoints, points } of nd) {
    const first = points[0];
    const last = points[npoints - 1];
    for (const p of points) within[p.y * w + p.x] = dealt.length;
    dealt.push({
      x: first.x,
      y: first.y,
      w: last.x - first.x + 1,
      h: last.y - first.y + 1,
    });
    const p = points[randomUpto(rs, npoints)];
    at.push(p.y * w + p.x);
    numbers[p.y * w + p.x] = area;
    shapes[p.y * w + p.x] = shape;
  }

  for (let moved = 0; moved <= MAX_NUMBERS_MOVED; moved++) {
    const answers = firstTwoAnswers(w, h, clues, DEALING_BUDGET);
    if (answers === null) return null;
    // An answer lists its rectangles in the reading order of the numbers.
    const holders: number[] = [];
    for (let i = 0; i < w * h; i++) if (numbers[i]) holders.push(within[i]);
    const strayed = answers
      .map((answer) =>
        answer.flatMap((rect, i) =>
          sameRect(rect, dealt[holders[i]]) ? [] : [{ k: holders[i], rect }],
        ),
      )
      .find((astray) => astray.length > 0);
    // The division as dealt is an answer, so with no other it is the only one.
    if (!strayed) return clues;
    const { k, rect } = strayed[randomUpto(rs, strayed.length)];
    const outside = nd[k].points.filter(
      (p) =>
        !(
          p.x >= rect.x &&
          p.x < rect.x + rect.w &&
          p.y >= rect.y &&
          p.y < rect.y + rect.h
        ),
    );
    const to = outside[randomUpto(rs, outside.length)];
    numbers[at[k]] = 0;
    shapes[at[k]] = SHAPE_ANY;
    at[k] = to.y * w + to.x;
    numbers[at[k]] = nd[k].area;
    shapes[at[k]] = nd[k].shape;
  }
  return null;
}

/**
 * A small Unreasonable board is rare, and a draw of it is cheap. Measured
 * 2026-10-10, mean draws for a board over ten deals: 10,500 at 4×4, 7,400 at
 * 2×12, 6,100 at 3×5, 2,800 at 2×40. A board of 4×5 or more that is not a
 * strip takes 100 to 400 at every size tried, up to 70×70.
 */
export function newDesc(
  params: RectParams,
  rs: RandomState,
): { desc: string; aux: string } {
  const { w, h } = params;
  const label = `rect: generation (${w}x${h})`;
  if (params.diff === DIFF_UNREASONABLE) {
    const { grid, clues } = dealUnreasonable({
      label,
      draw() {
        const { grid, nd } = division(params, rs);
        const clues = mendedNumbers(params, rs, nd);
        return clues && { grid, clues };
      },
      strip:
        params.mode === MODE_PATCHES
          ? ({ clues }, one) => stripClues(rs, clues, one)
          : undefined,
      deduced: ({ clues }) => ladderFinishes(w, h, clues),
      answer: ({ clues }, budget) => searchAnswers(w, h, clues, budget),
    });
    return { desc: descOf(w * h, clues), aux: auxOf(w, h, grid) };
  }
  const attempt = retryLimit(label);
  for (;;) {
    attempt();
    const { grid, nd } = division(params, rs);
    const board = deducedBoard(params, rs, grid, nd);
    if (board) return board;
  }
}
