/** How a fill board is shown, as it loads, to be one the game can solve
 * (`contract/desc-error.ts`). */

import type { Game } from "../contract/game.ts";
import { searchTiers } from "../solve/answer-search.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import type { Clues, FillBoard } from "./board.ts";
import { holdsAnswer } from "./desc.ts";
import type { FillParams } from "./game-id.ts";
import { opensCells } from "./probe.ts";
import { answerSearched, type SearchedFillModule, searches } from "./search.ts";
import { solveBoard } from "./solving.ts";

/** How a board is shown to be one the game can solve: each tier's solver
 * where it has tiers, else whether its one solver finishes it. */
export function loadCheck<C extends Clues<C> & object>(
  module: SearchedFillModule<C>,
  newState: (p: FillParams, desc: string) => FillBoard<C>,
): Pick<Game<FillParams, FillBoard<C>, unknown>, "difficulty" | "finishesByDeduction"> {
  if (searches(module))
    return {
      difficulty: searchTiers(module.tiers).contract({
        newState,
        deductionFinishes: (b, cap) => solveBoard(module, b, cap).verdict === "solved",
        answerOf: (b) => answerSearched(module, b),
      }),
    };
  // A board holding its answer has one, whatever the ladder can reach before
  // its clues are revealed, and its hint probes on where the ladder stops, so
  // there is nothing deduction has to finish. A board opened a square at a
  // time is not yet checked at all: its hint does not probe.
  const opening = opensCells(module.probed);
  const verdict = (b: FillBoard<C>, cap: number) =>
    b.held !== null || b.undealt !== null
      ? "solved"
      : solveBoard(module, b, cap).verdict;
  if (
    module.tiers.length === 1 &&
    module.deal !== undefined &&
    holdsAnswer(module.deal) &&
    !opening
  )
    return { finishesByDeduction: nothingToDeduce };
  return module.tiers.length === 1
    ? { finishesByDeduction: (b) => verdict(b, 0) === "solved" }
    : {
        difficulty: {
          solveAtCap: (p, desc, cap) => verdict(newState(p, desc), cap),
        },
      };
}
