/**
 * A fill board of lines through numbers (`play.trace.numbered`), as the
 * stroke that draws a line again and the line colors read it
 * (`mechanics/line-ahead.ts`, `mechanics/line-chains.ts`).
 */

import { squareEdges } from "../board/square-edges.ts";
import type { NumberedLines } from "../mechanics/line-ahead.ts";
import type { ClueList } from "../solve/describe-runtime.ts";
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
