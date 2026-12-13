/**
 * What drawing a line is in Path: the rules the engine's line drawing takes,
 * and the board a drag would leave.
 *
 * Here and not in `index.ts` so that `render.ts`, which shows a drag as it
 * would be released, reads the same rules (docs/rendering.md § "A
 * simulated-release preview lives in `moves.ts`").
 */

import { squareEdges } from "../../engine/board/square-edges.ts";
import { lineAhead } from "../../engine/mechanics/line-ahead.ts";
import {
  type EdgeChange,
  type EdgeMark,
  LINE,
  type LineRules,
} from "../../engine/mechanics/line-drawing.ts";
import { MODE_PATH, type PathState } from "./state.ts";

/** The lines each square takes, no loops, walls no input changes, and a
 * drag from a number or the middle of a line that replaces the line ahead. */
export const pathLines: LineRules<PathState> = {
  mark: (state, e) => state.edges[e] as EdgeMark,
  takes: (state, i) => state.takes[i],
  loops: false,
  fixed: (state, e) => state.walls[e] === 1,
  restarts: (state, i, toward) =>
    lineAhead(
      {
        g: squareEdges(state.w, state.h),
        lined: (e) => state.edges[e] === LINE,
        numberAt: (at) => state.ends[at],
        takes: (at) => state.takes[at],
        ordered: state.mode === MODE_PATH,
        highest: Math.max(...state.ends),
      },
      i,
      toward,
    ),
};

/** The edges of `state` with `changes` made. */
export function withChanges(
  state: PathState,
  changes: readonly EdgeChange[],
): Uint8Array {
  const edges = state.edges.slice();
  for (const { edge, mark } of changes) edges[edge] = mark;
  return edges;
}
