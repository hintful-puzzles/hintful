/**
 * A fill board of lines through numbers (`play.trace.numbered`), as the
 * stroke that draws a line again and the line colors read it
 * (`mechanics/line-ahead.ts`, `mechanics/line-chains.ts`).
 */

import { pieceThrough, squareEdges } from "../board/square-edges.ts";
import type { NumberedLines } from "../mechanics/line-ahead.ts";
import type { CellMarks } from "../solve/cell-marks.ts";
import { type ClueList, PLACE } from "../solve/describe-runtime.ts";
import { cellsOfFacts, type Taken } from "../solve/ladder-walk.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  spaceOf,
  takesAt,
} from "./board.ts";

/** Board `b`'s lines, the edges holding `line`, through the numbers of the
 * clue kind `clue`. */
export function numberedLines<C extends Clues<C>>(
  module: FillModule<C>,
  b: FillBoard<C>,
  clue: string,
  line: number,
): NumberedLines {
  const g = squareEdges(b.w, b.h);
  const sp = spaceOf(module, b);
  const list = b.dealt[clue as keyof C] as ClueList;
  return {
    g,
    lined: (e) => b.values[sp.edgeOf(g.a[e], g.b[e])] === line,
    numberAt: (i) => (list.byAt[i] < 0 ? 0 : list.v[list.byAt[i]]),
    takes: takesAt(module, b),
    ordered: module.ordersLines?.(sp, b.dealt) ?? false,
    highest: list.v.reduce((m, v) => Math.max(m, v), 0),
  };
}

/**
 * What a hint's plan goes on from on a board of lines through numbers: a
 * player follows a line from its number, so the walk keys continuity on the
 * numbers of the lines a firing reads and draws, not on their squares. A
 * cross writes none, as it serves the line in hand, so the plan stays with
 * it. A piece of line that meets no number has none.
 */
export function lineContinuity<C extends object>(
  b: FillBoard<C>,
  m: CellMarks,
  clue: string,
  line: number,
): {
  numbersOf(cells: readonly number[]): number[];
  writes(taken: Taken): number[];
} {
  const g = squareEdges(b.w, b.h);
  const list = b.dealt[clue as keyof C] as ClueList;
  const lined = (e: number) => m.grid[m.sp.edgeOf(g.a[e], g.b[e])] === line;
  /** The lowest number on each cell's piece of line. */
  const numbersOf = (cells: readonly number[]): number[] =>
    cells.flatMap((c) => {
      const on = pieceThrough(g, lined, c).flatMap((i) =>
        list.byAt[i] < 0 ? [] : [list.v[list.byAt[i]]],
      );
      return on.length === 0 ? [] : [Math.min(...on)];
    });
  return {
    numbersOf,
    writes: (taken) =>
      numbersOf(
        cellsOfFacts(
          m,
          taken.facts.filter((_, i) => {
            const at = i - (i % 3);
            return taken.facts[at] === PLACE && taken.facts[at + 2] === line;
          }),
        ),
      ),
  };
}
