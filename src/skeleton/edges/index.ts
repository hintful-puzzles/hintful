/**
 * Skeleton: draw one loop through every square, along the edges between
 * them, never crossing a wall.
 *
 * This file is the `Game` object and the glue around it: the input, the
 * answer, the hint's gesture. The rules a line obeys are in
 * [`solver.ts`](./solver.ts), and the board in [`state.ts`](./state.ts).
 */

import type { DifficultyContract } from "../../engine/contract/difficulty.ts";
import type { Game, SolveResult } from "../../engine/contract/game.ts";
import { NO_SOLUTION } from "../../engine/contract/solve-failure.ts";
import type { GameStatus } from "../../engine/contract/types.ts";
import { transposeDimensions } from "../../engine/game-id/params.ts";
import { newCursor } from "../../engine/input/pointer.ts";
import {
  type EdgeMistake,
  edgeMistakes,
  lineDrawing,
} from "../../engine/mechanics/line-drawing.ts";
import { newSkeletonDesc } from "./generator.ts";
import {
  type SkeletonHighlights,
  skeletonHint,
  skeletonJudgeMove,
  skeletonKeepTrack,
} from "./hint.ts";
import { skeletonLines } from "./moves.ts";
import {
  colors,
  computeSize,
  layout,
  newDrawState,
  PREFERRED_TILE_SIZE,
  redraw,
  type SkeletonDrawState,
} from "./render.ts";
import {
  answerOf,
  callouts,
  isComplete,
  SKELETON_RUNGS,
  type SkeletonRung,
  solveSkeleton,
} from "./solver.ts";
import {
  decodeParams,
  defaultParams,
  encodeParams,
  executeMove,
  menu,
  newState,
  paramConfig,
  type SkeletonMove,
  type SkeletonParams,
  type SkeletonState,
  type SkeletonUi,
  textFormat,
  validateParams,
} from "./state.ts";

function newUi(_state: SkeletonState): SkeletonUi {
  return { cursor: newCursor(), stroke: null };
}

// --- input ------------------------------------------------------------------

const input = lineDrawing<SkeletonState, SkeletonUi, SkeletonDrawState, SkeletonMove>(
  skeletonLines,
  {
    layout: (ds) => layout(ds.tileSize),
    move: (_state, changes) => ({ kind: "edges", changes }),
  },
);

/** The right button's drag, which crosses every edge it passes. Not a `Game`
 * member, so the test of it imports it from here. */
export const crossDrag = input.crossDrag;

// --- the answer -------------------------------------------------------------

function status(s: SkeletonState): GameStatus {
  return isComplete(s) ? "solved" : "ongoing";
}

function solve(orig: SkeletonState): SolveResult<SkeletonMove> {
  const edges = answerOf(orig.w, orig.h, orig.walls);
  if (edges === null) return { ok: false, error: NO_SOLUTION };
  return { ok: true, move: { kind: "solve", edges } };
}

/** No edge of a board the ladder cannot finish is a mistake: it has no
 * answer to compare with. */
function findMistakes(state: SkeletonState): readonly EdgeMistake[] {
  const answer = answerOf(state.w, state.h, state.walls);
  return answer === null ? [] : edgeMistakes(state.edges, answer);
}

const difficulty: DifficultyContract<SkeletonParams> = {
  solveAtCap: (p, desc, cap) => {
    const s = newState(p, desc);
    return solveSkeleton(s, cap);
  },
};

export const skeletonGame: Game<
  SkeletonParams,
  SkeletonState,
  SkeletonMove,
  SkeletonUi,
  SkeletonDrawState,
  EdgeMistake,
  SkeletonHighlights,
  SkeletonRung
> = {
  id: "skeleton",

  defaultParams,
  menu,
  encodeParams,
  decodeParams,
  validateParams,
  transposeParams: transposeDimensions(),
  paramConfig,

  newDesc: newSkeletonDesc,
  newState,
  newUi,

  interpretMove: input.interpretMove,
  executeMove,
  status,

  solve,
  deal: { tiers: difficulty },
  mistakes: {
    find: findMistakes,
    clear: (state, mistakes) =>
      input.clearEdges(
        state,
        mistakes.map((m) => m.edge),
      ),
  },
  textFormat,
  callouts,
  hint: {
    plan: skeletonHint,
    judgeMove: skeletonJudgeMove,
    rungs: SKELETON_RUNGS,
    marks: {
      roles: {
        ring: "the edges the step decides, drawn as the line or cross it asks for.",
        outline:
          "the squares it reasons from, and the edges it tries lines on, drawn thin.",
      },
    },
    keepTrack: skeletonKeepTrack,
    play: {
      gesture: (state, _ui, ds, move) =>
        move.kind === "edges" ? input.hintGesture(state, ds, move.changes) : [],
    },
  },

  colors,
  preferredTileSize: PREFERRED_TILE_SIZE,
  computeSize,
  newDrawState,
  redraw,

  animLength: () => 0,
};
