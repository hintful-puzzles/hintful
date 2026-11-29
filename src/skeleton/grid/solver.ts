/**
 * Skeleton's solver: the ladder `skeleton.description.yaml` states, compiled,
 * on the engine's marks and runner (`engine/solve/cell-marks.ts` and
 * `ladder-runtime.ts`), and the answer check its rules compile to.
 *
 * {@link solveSkeleton} runs the ladder to a fixpoint, which is how the
 * generator grades a board and how Solve and the mistake check find the
 * answer. {@link hintWalk} hands the engine the ladder to take one firing at
 * a time, and the hint narrates each (docs/solver-and-generator.md § "One engine, two
 * projections").
 *
 * Both techniques only ever decide a square the numbers force, so a board the
 * ladder finishes has exactly one answer.
 */

import type { DifficultyVerdict } from "../../engine/contract/difficulty.ts";
import { rulesCallouts } from "../../engine/hint/callouts.ts";
import { CellMarks } from "../../engine/solve/cell-marks.ts";
import type { FiringTally } from "../../engine/solve/deduction-fixpoint.ts";
import { cluesWhere, describedSpace } from "../../engine/solve/describe-runtime.ts";
import { describedRules } from "../../engine/solve/described-rules.ts";
import {
  describedLadder,
  type LadderEntry,
  ladderTechniques,
  runLadder,
  TIERS as SCALE,
} from "../../engine/solve/ladder-runtime.ts";
import * as skeleton from "../../generated/skeleton/grid/skeleton.compiled.ts";
import {
  BLANK,
  CROSSED,
  DIFF_NORMAL,
  FILLED,
  NO_CLUE,
  type SkeletonMark,
} from "./state.ts";

/** The rungs, easiest first: the techniques whose firings a hint says. */
export const SKELETON_RUNGS = skeleton.SAYS_KINDS;
export type SkeletonRung = (typeof SKELETON_RUNGS)[number];

/** The board the ladder works on: the clues, and a grid of
 * {@link SkeletonMark}s it writes as it goes. */
export interface SkeletonBoard {
  w: number;
  h: number;
  clues: Int8Array;
  grid: Uint8Array;
}

/** The board's numbers as the description reads them. */
function dealtOf({ clues }: SkeletonBoard): skeleton.Dealt {
  return { count: cluesWhere(clues, (n) => n !== NO_CLUE) };
}

/** The values a square may hold: shaded or clear. */
const DOMAIN = (1 << FILLED) | (1 << CROSSED);

/** The marks the ladder reads, on `board.grid` itself. */
function marksOf(board: SkeletonBoard): CellMarks {
  const m = new CellMarks(
    describedSpace(skeleton.units, board.w, board.h),
    DOMAIN,
    board.grid,
  );
  m.seed(board.grid);
  return m;
}

/** The rules the description compiles to, read off a board. A blank square
 * counts as clear, so a player need cross nothing out to finish. */
const rules = describedRules(skeleton, {
  grid: (b: SkeletonBoard) => b.grid.map((m) => (m === FILLED ? FILLED : CROSSED)),
  size: (b) => [b.w, b.h],
  deals: (b): [skeleton.Dealt] => [dealtOf(b)],
});

/** The parts of a solved board the description points out. */
export const callouts = rulesCallouts(rules);

/** Whether every number counts the shaded squares beside it. */
export function isComplete(board: SkeletonBoard): boolean {
  return rules.isAnswer(board, rules.grid(board));
}

/**
 * Solve in place with the ladder capped at tier `cap`, and say how it ended.
 * `firings` takes a count of each rung's firings, for a census.
 */
export function solveSkeleton(
  board: SkeletonBoard,
  cap: number,
  firings?: FiringTally,
): DifficultyVerdict {
  const m = marksOf(board);
  const { entries } = describedLadder(skeleton, dealtOf(board));
  const impossible = runLadder(m, ladderTechniques(m, entries, { [SCALE]: cap }, {}), {
    firings,
  });
  if (impossible) return "impossible";
  const unfinished = board.grid.some(
    (mark, i) => mark === BLANK && board.clues[i] === NO_CLUE,
  );
  if (unfinished) return "unsolved";
  return isComplete(board) ? "solved" : "impossible";
}

/** The answer to a board's clues, or `null` where the ladder does not reach
 * one. */
export function answerOf(
  w: number,
  h: number,
  clues: Int8Array,
): readonly SkeletonMark[] | null {
  const board: SkeletonBoard = { w, h, clues, grid: new Uint8Array(w * h) };
  if (solveSkeleton(board, DIFF_NORMAL) !== "solved") return null;
  return Array.from(board.grid, (m) => m as SkeletonMark);
}

/**
 * What the hint walks: the player's marks on a copy of the board, and the
 * ladder. The engine takes one firing at a time from it, the one that carries
 * on from the squares the last decided (`engine/hint/described-firing-hint.ts`).
 */
export function hintWalk(
  state: SkeletonBoard,
  _cap: number,
): { marks: CellMarks; entries: readonly LadderEntry[] } {
  const board: SkeletonBoard = { ...state, grid: state.grid.slice() };
  return {
    marks: marksOf(board),
    entries: describedLadder(skeleton, dealtOf(board)).entries,
  };
}
