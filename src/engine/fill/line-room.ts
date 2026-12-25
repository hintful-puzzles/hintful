/**
 * What a board of lines (`play.lines`) has at a square and has room for,
 * which a press is refused by: a square marked to hold none takes no line,
 * and no line goes past what its squares take or across another.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, listOf, spaceOf, takesAt } from "./board.ts";
import { type FillPlay, isLineValue } from "./play.ts";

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

/** Whether the line on edge `e` would give neither of its squares more lines
 * than it can have, and cross no line. */
export function lineFits(module: FillModule, board: FillBoard, e: number): boolean {
  const sp = spaceOf(module, board);
  const takes = takesAt(module, board);
  const x = sp.crossing[e];
  if (x >= 0 && isLineValue(module.play ?? {}, board.values[x])) return false;
  return [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]].every(
    (c) =>
      sp.cellEdges[c].filter(
        (f) => f !== e && isLineValue(module.play ?? {}, board.values[f]),
      ).length < takes(c),
  );
}

/** Whether square `c` holds a number and an arrow, on which no line runs. */
export const holdsArrow = (module: FillModule, board: FillBoard, c: number): boolean =>
  (module.deal?.arrowed ?? []).some((kind) => listOf(board.dealt, kind).byAt[c] >= 0);
