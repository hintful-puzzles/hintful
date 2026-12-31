/**
 * Check & Save's per-cell verdict for a game whose player writes one value per
 * cell, and may pencil a set of candidates there: a placed value that differs from
 * the solution is wrong, and so is a blank cell whose marks have crossed out
 * the solution's value (docs/mechanics.md § "Pencil marks: the full
 * note-taking UX"). Marks carrying extra candidates beside the answer are
 * ordinary mid-solve state, and a cell with no marks says nothing.
 *
 * The note half is what a candidate hint's soundness rests on: the hint reasons
 * from the marks, so a mark set without its cell's answer is a false premise
 * the hint must refuse on rather than narrate from.
 */

import { valueBit } from "../../board/candidate-bits.ts";

export type EntryMistakeKind = "cell" | "note";

/** One board, cell-indexed, as the check reads it. */
export interface EntryBoard {
  /** The unique solution's value per cell. */
  answer: ArrayLike<number>;
  /** The player's placed value per cell, 0 where there is none. */
  entry: ArrayLike<number>;
  /** The player's pencil mask per cell, value `n` at bit `n`. */
  notes: ArrayLike<number>;
}

/** Cell `i`'s verdict. */
export function entryMistake(board: EntryBoard, i: number): EntryMistakeKind | null {
  const answer = board.answer[i];
  const entry = board.entry[i];
  if (entry !== 0) return entry === answer ? null : "cell";
  const notes = board.notes[i];
  return notes !== 0 && !(notes & valueBit(answer)) ? "note" : null;
}
