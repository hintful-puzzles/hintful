/**
 * How many answers a probed board has: the answers that agree with every clue
 * probes can reveal. A board with several could not be judged against the one
 * its desc holds, so it is neither dealt nor loaded.
 */

import type { FillBoard, FillModule } from "./board.ts";
import { spaceOf } from "./board.ts";
import { opensCells, probe } from "./probe.ts";
import { rowsOf } from "./row-probe.ts";
import { type SearchedFillModule, searchAgainst } from "./search.ts";

/** The positions the count may try. Past it the count settles nothing: a deal
 * places elsewhere, and a loaded board loads, since refusing it would refuse a
 * board with one answer that is slow to prove. */
const PROBED_BUDGET = 20_000;

/** Every clue of the probed kind revealed on `board`, which holds its answer. */
const allProbed = <C>(module: FillModule<C>, board: FillBoard<C>): FillBoard<C> =>
  probe(
    module,
    board,
    spaceOf(module, board).slots.map((_, s) => s),
  );

/** Whether the held answer is the only one, with every probe made. */
export function probedAnswer<C>(
  module: SearchedFillModule<C>,
  board: FillBoard<C>,
): "one" | "several" | "out-of-reach" {
  const { held } = board;
  if (held === null) throw new Error("probed answer: the board holds none");
  // A board opened a square at a time has one answer by construction: opening
  // every square that can be opened names them all. So has one probed by rows,
  // since the answer written as a row wins.
  if (opensCells(module.probed) || rowsOf(module) !== null) return "one";
  // The whole ladder: a probed board has no search tier to stop below.
  const kind = searchAgainst(
    module,
    allProbed(module, board),
    held,
    PROBED_BUDGET,
    undefined,
    module.tiers.length - 1,
  ).kind;
  if (kind === "none") throw new Error("probed answer: the held one breaks a clue");
  return kind;
}
