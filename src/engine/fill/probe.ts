/**
 * A probed clue kind (`clues.<kind>.probed`): a board is dealt none of its
 * clues, and each probe, a move at a slot, reveals the one the board's held
 * answer gives there. The revealed clues are the board's own, so the rules,
 * the ladder and the hint read what the player has found out and no more, and
 * undo takes a probe back with the board it made.
 */

import { type ClueList, clueList, type GridSpace } from "../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, listOf, spaceOf } from "./board.ts";
import type { Given } from "./game-id.ts";
import type { ProbedSays } from "./probe-hint.ts";

/** What a compiled module says of its probed kind. */
export interface Probed {
  readonly kind: string;
  /** What a press on a slot does, for the Controls paragraph. */
  readonly does: string;
  /** What a hint says beyond the ladder's steps (`probe-hint.ts`). */
  readonly says: ProbedSays;
  /** Where the values are slots, one past the last saying none: the letter
   * of a clue naming its own slot, and of one naming none. */
  readonly twins?: { readonly back: string; readonly none: string };
}

/** The clues a fresh board holds of the probed kind: none. */
export const unprobed = (sp: GridSpace): ClueList => clueList([], [], sp.slots.length);

/** `board`'s clues of the probed kind. */
export const probedList = <C>(probed: Probed, board: FillBoard<C>): ClueList =>
  listOf(board.dealt, probed.kind as keyof C);

/** The board with the clue at each of `slots` revealed, and at each one's
 * twin, in that order after those already revealed. */
export function probeSlots<C>(
  module: FillModule<C>,
  board: FillBoard<C>,
  slots: readonly number[],
): FillBoard<C> {
  const { probed, deriveClues } = module;
  const { held } = board;
  if (probed === undefined || deriveClues === undefined || held === null)
    throw new Error("edit: the board probes nothing");
  const sp = spaceOf(module, board);
  // The sizes the params give are among the board's clues.
  const all = listOf(
    deriveClues(held, sp, {}, board.dealt as Given),
    probed.kind as keyof C,
  );
  const had = probedList(probed, board);
  const at = Array.from(had.at);
  const v = Array.from(had.v);
  const reveal = (s: number): number => {
    const value = all.valueAt[s];
    if (value < 0) throw new Error(`edit: no ${probed.kind} at slot ${s}`);
    if (!at.includes(s)) {
      at.push(s);
      v.push(value);
    }
    return value;
  };
  for (const s of slots) {
    if (!Number.isInteger(s) || s < 0 || s >= sp.slots.length)
      throw new Error(`edit: no slot ${s}`);
    const value = reveal(s);
    if (probed.twins !== undefined && value < sp.slots.length) reveal(value);
  }
  return {
    ...board,
    dealt: { ...board.dealt, [probed.kind]: clueList(at, v, sp.slots.length) },
  };
}

/** The slots lit with slot `s`: itself, and its twin where its clue names
 * one. */
export function litWith<C>(
  probed: Probed,
  board: FillBoard<C>,
  s: number,
): readonly number[] {
  const value = probedList(probed, board).valueAt[s];
  return probed.twins !== undefined &&
    value >= 0 &&
    value in probedList(probed, board).byAt
    ? [s, value]
    : [s];
}

/** What is written at slot `s`: its number or letter, `null` where nothing
 * is revealed there. A pair of twins shares the number of its place among
 * the pairs, in the order they were revealed. */
export function probedText<C>(
  probed: Probed,
  board: FillBoard<C>,
  s: number,
): string | null {
  const list = probedList(probed, board);
  const value = list.valueAt[s];
  if (value < 0) return null;
  const { twins } = probed;
  if (twins === undefined) return String(value);
  if (value === s) return twins.back;
  if (value >= list.byAt.length) return twins.none;
  let pairs = 0;
  for (let k = 0; k < list.at.length; k++) {
    const a = list.at[k];
    const b = list.v[k];
    // A pair counts once, at the first of its two to be revealed.
    if (b === a || b >= list.byAt.length || list.byAt[b] < k) continue;
    pairs++;
    if (a === s || b === s) break;
  }
  return String(pairs);
}
