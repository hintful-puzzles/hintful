/** How a fill board is shown, as it loads, to be one the game can solve
 * (`contract/desc-error.ts`). */

import type { Search, TieredDeal, UntieredDeal } from "../contract/game.ts";
import { searchTiers } from "../solve/answer-search.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import type { FillBoard } from "./board.ts";
import { digsOut } from "./deal/mend-held.ts";
import { holdsAnswer } from "./desc.ts";
import type { FillParams } from "./game-id.ts";
import type { FillMove } from "./notes.ts";
import { opensCells } from "./probe/probe.ts";
import { answerSearched, type SearchedFillModule, searches } from "./search.ts";
import { solveBoard } from "./solving.ts";
import { stateOf } from "./states.ts";

/** How a board is shown to be one the game can solve: each tier's solver
 * where it has tiers, else whether its one solver finishes it. Tiers that
 * search come with `revealer` as the game's search. */
export function loadCheck(
  module: SearchedFillModule,
  newState: (p: FillParams, desc: string) => FillBoard,
  revealer: Search<FillBoard, FillMove>,
): {
  held: TieredDeal<FillParams> | UntieredDeal<FillBoard>;
  search?: Search<FillBoard, FillMove>;
} {
  const { answers, finishes } = stateOf(module) ?? {};
  if (searches(module)) {
    const { tiers, search } = searchTiers(module.tiers).contract({
      newState,
      deductionFinishes: (b, cap) =>
        finishes?.(module, b, cap) ?? solveBoard(module, b, cap).verdict === "solved",
      answerOf: (b) => answers?.(module, b) ?? answerSearched(module, b),
      revealOne: revealer.revealOne,
    });
    return { held: { tiers }, search };
  }
  // A board holding its answer has one, whatever the ladder can reach before
  // its clues are revealed, and a hint at a slot probes on where the ladder
  // stops, so there is nothing deduction has to finish. A board opened a
  // square at a time is never probed for the player, so the ladder has to dig
  // it out from the square its desc says was opened first. One whose desc says
  // none, or has no answer yet, has nothing to dig from.
  const opening = opensCells(module.probed);
  const verdict = (b: FillBoard, cap: number) => {
    if (finishes !== undefined && answers !== undefined) {
      if (finishes(module, b, cap)) return "solved";
      return answers(module, b).kind === "none" ? "impossible" : "unsolved";
    }
    if (opening && b.first !== null) return digsOut(module, b) ? "solved" : "unsolved";
    return b.held !== null || b.undealt !== null
      ? "solved"
      : solveBoard(module, b, cap).verdict;
  };
  if (
    module.tiers.length === 1 &&
    module.deal !== undefined &&
    holdsAnswer(module.deal) &&
    !opening
  )
    return { held: { finishesByDeduction: nothingToDeduce } };
  return {
    held:
      module.tiers.length === 1
        ? { finishesByDeduction: (b) => verdict(b, 0) === "solved" }
        : {
            tiers: { solveAtCap: (p, desc, cap) => verdict(newState(p, desc), cap) },
          },
  };
}
