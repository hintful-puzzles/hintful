/**
 * An explicit check (`play.check`): a board whose answer its desc holds is won
 * by saying so, and not by the marks alone, since a probe would tell the player
 * what they have not yet claimed. A wrong check shows one probed clue the
 * marks would give otherwise, revealing it where the player had not, and the
 * board's next change takes the showing away.
 */

import type { ClueList } from "../solve/describe-runtime.ts";
import { rulesOf } from "./answer.ts";
import { type FillBoard, type FillModule, listOf, spaceOf } from "./board.ts";
import type { Given } from "./game-id.ts";
import { probe, probedList } from "./probe.ts";

/** What the last change said of the board, where it was a check: that it is
 * the answer, or the slot whose clue says it is not, `revealed` where the
 * check probed it. */
export type Checked = "right" | { readonly slot: number; readonly revealed: boolean };

/** The values a check reads: an open cell as the value it reads as. */
const claimed = <C>(module: FillModule<C>, board: FillBoard<C>): Int16Array => {
  const blank = module.play?.blank ?? 0;
  return Int16Array.from(board.values, (v) => (v === 0 ? blank : v));
};

/** Whether the board as claimed breaks no rule, and no clue but a probed one,
 * which only the check may say of it. */
function checkable<C>(module: FillModule<C>, board: FillBoard<C>): boolean {
  return rulesOf(module).violations(board, claimed(module, board)).length === 0;
}

/** Whether the player may check the board now: not one already judged. */
export const offersCheck = <C>(module: FillModule<C>, board: FillBoard<C>): boolean =>
  module.play?.check !== undefined &&
  board.checked === null &&
  checkable(module, board);

/** The status bar's words for a board with a check: what to do, or what the
 * last one said, then how many have been wrong. */
export function checkStatus<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  wrong: number,
): string[] {
  const { checked } = board;
  const says = module.play?.check;
  if (says === undefined) return [];
  return [
    ...(checked !== null && checked !== "right" ? [says.wrong] : []),
    ...(offersCheck(module, board) ? [says.ready] : []),
    ...(wrong > 0 ? [`Errors: ${wrong}`] : []),
  ];
}

/** `board` as a check leaves it. */
export function checkBoard<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
): FillBoard<C> {
  const { probed, deriveClues } = module;
  if (
    module.play?.check === undefined ||
    probed === undefined ||
    deriveClues === undefined
  )
    throw new Error("edit: the board is not checked");
  if (board.held === null || !checkable(module, board))
    throw new Error("edit: the board is not to be checked as it stands");
  const sp = spaceOf(module, board);
  const values = claimed(module, board);
  const cluesOf = (g: Int16Array): ClueList =>
    listOf(deriveClues(g, sp, {}, board.dealt as Given), probed.kind as keyof C);
  const theirs = cluesOf(values);
  const answers = cluesOf(board.held);
  const shown = probedList(probed, board);
  const contradicted: number[] = [];
  const telling: number[] = [];
  for (const s of sp.slots.keys()) {
    const at = shown.valueAt[s];
    if (at >= 0) {
      if (theirs.valueAt[s] !== at) contradicted.push(s);
    } else if (answers.valueAt[s] !== theirs.valueAt[s]) telling.push(s);
  }
  // The same claim is shown the same clue, however often it is made, and a
  // saved one replays to it: a hash of the claim picks it, not the generator's
  // randomness, which a move has none of.
  const hash = values.reduce((h, v) => (Math.imul(h, 31) + v) >>> 0, 1);
  const pick = (slots: readonly number[]) => slots[hash % slots.length];
  if (contradicted.length > 0)
    return { ...board, checked: { slot: pick(contradicted), revealed: false } };
  if (telling.length > 0) {
    const slot = pick(telling);
    return {
      ...probe(module, board, [slot]),
      checked: { slot, revealed: true },
    };
  }
  // Every probe answers the claim as it answers the answer.
  return { ...board, checked: "right" };
}
