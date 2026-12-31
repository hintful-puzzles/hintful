/**
 * What a square of a board of lines (`play.lines`) holds: a line that runs to
 * it or leaves the board there, or an arrow, on which none runs. Apart from
 * `line-room.ts` so that what an extra keeps on the board, which `board.ts`
 * reads, can ask it without importing that back.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "./board.ts";
import { listOf } from "./clues.ts";
import { type FillPlay, isLineValue } from "./play.ts";
import { spaceOf } from "./space.ts";

/** Whether a line of `play`'s runs to square `c` on the values `grid`. */
export const lineAt = (
  play: Pick<FillPlay, "primary" | "trace">,
  sp: GridSpace,
  grid: ArrayLike<number>,
  c: number,
): boolean => sp.cellEdges[c].some((e) => isLineValue(play, grid[e]));

/** Whether square `c` already holds a line, one drawn to it or leaving the
 * board there, so it cannot be marked to hold none. */
export function holdsLine(module: FillModule, board: FillBoard, c: number): boolean {
  const sp = spaceOf(module, board);
  return (
    (module.exitsOf?.(sp, board.dealt, c) ?? 0) > 0 ||
    lineAt(module.play ?? {}, sp, board.values, c)
  );
}

/** Whether square `c` holds a number and an arrow, on which no line runs. */
export const holdsArrow = (module: FillModule, board: FillBoard, c: number): boolean =>
  (module.deal?.arrowed ?? []).some((kind) => listOf(board.dealt, kind).byAt[c] >= 0);
