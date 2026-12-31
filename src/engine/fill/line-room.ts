/**
 * What a board of lines (`play.lines`) has room for, which a press is refused
 * by: no line goes past what its squares take or across another.
 */

import { type FillBoard, type FillModule, spaceOf, takesAt } from "./board.ts";
import { isLineValue } from "./play.ts";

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
