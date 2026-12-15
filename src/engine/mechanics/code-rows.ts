/**
 * The working row: a row the player writes a value a slot and submits whole, as
 * a guess or a word, held in the `Ui` until then. A value lands in the slot the
 * player selected, else the first open one, and the cursor then rests where the
 * next will go; Backspace rubs out the selected slot, or the last one typed.
 * Each user keeps its own keys, picture and the routing of taps and keys onto
 * these operations.
 */

import type { GridCursor } from "../input/pointer.ts";

/**
 * The fields of a member's `Ui` the working row is edited through.
 */
export interface WorkingRow {
  /** The row being composed, a value a slot, `0` empty. */
  readonly entries: number[];
  /**
   * `x` is the slot the next value goes in, `0..n`, where `n` is the submit
   * position. One-dimensional (`y` stays `0`), because a value is named by its
   * own key rather than picked out of a list.
   */
  cursor: GridCursor;
  /** Notes mode: a value key notes the value in the square under the cursor
   * instead of entering it in the row. Absent where the board takes no notes,
   * whose `Ui` then reads to the engine as taking none. */
  pencilMode?: boolean;
  /** Whether the row as it stands may be submitted. */
  ready: boolean;
}

/** Whether a row's entries may be submitted: each member's own rule. */
export type IsReady = (entries: readonly number[]) => boolean;

/** The first slot of the working row with nothing in it, or `-1`. */
function firstOpen(row: WorkingRow): number {
  return row.entries.indexOf(0);
}

/** The slot the player has selected, when the cursor is shown on one, or `-1`. */
function selectedSlot(row: WorkingRow): number {
  return row.cursor.visible && row.cursor.x < row.entries.length ? row.cursor.x : -1;
}

/**
 * Park the cursor where the next value will go: the first open slot, else the
 * submit position.
 *
 * Filling the first *open* slot, rather than advancing by one index, is what
 * keeps a row pre-filled out of order (Guess's holds) from having a slot the
 * player asked to keep overwritten by the next key.
 *
 * A row that is full but cannot be submitted has nowhere for the next value,
 * and the submit position would draw the submit box around a row that will not
 * go. There the cursor rests on slot `kept`, or with `kept` at `-1` is hidden,
 * so a value typed next is declined ({@link FullRow}). In notes mode the cursor
 * names an answer slot, and the submit position is not one, so a full row
 * rests on its last slot.
 */
export function restCursor(row: WorkingRow, kept = 0): void {
  const n = row.entries.length;
  const open = firstOpen(row);
  const full = row.pencilMode === true ? n - 1 : row.ready ? n : kept;
  if (open < 0 && full < 0) row.cursor.visible = false;
  else row.cursor.x = open >= 0 ? open : full;
}

/** Write `value` (or `0`, empty) into `slot` and re-judge the row. */
function setEntry(
  row: WorkingRow,
  slot: number,
  value: number,
  isReady: IsReady,
): void {
  row.entries[slot] = value;
  row.ready = isReady(row.entries);
}

/**
 * Where the cursor goes when a value fills a row that cannot be submitted,
 * each member's choice by what makes its row unsendable:
 *
 * - `"stay"`: on the slot just filled, so the next value rewrites it. Guess's
 *   refusal is about a peg, a color repeated, and the peg last typed is the
 *   one that repeated.
 * - `"close"`: hidden, so a value typed past the end of the row is declined,
 *   as a word game's keyboard does. Wordguess's refusal is about the word, and
 *   rewriting its last letter would change a letter the player did not name.
 *   A slot the player selected to change keeps the cursor all the same.
 */
export type FullRow = "stay" | "close";

/**
 * Enter `value` where the player is pointing: the slot they selected, else the
 * first open one. Declines, returning `false`, when the row is full and nothing
 * is selected: there is nowhere for the value to go, and overwriting a slot the
 * player did not name would be a guess about which.
 */
export function enterValue(
  row: WorkingRow,
  value: number,
  isReady: IsReady,
  fullRow: FullRow = "stay",
): boolean {
  const chosen = selectedSlot(row);
  const open = firstOpen(row);
  const slot = chosen >= 0 ? chosen : open;
  if (slot < 0) return false;
  setEntry(row, slot, value, isReady);
  // The ring is the "where does the next one land" marker, so it is shown
  // whether or not the player has ever moved a cursor.
  row.cursor.visible = true;
  // A cursor on the first open slot is where it rests after each value, so
  // only a cursor elsewhere is a slot the player chose to change.
  const named = chosen >= 0 && chosen !== open;
  const kept = fullRow === "stay" || named ? slot : -1;
  restCursor(row, kept);
  return true;
}

/**
 * Rub out the selected slot, or, with nothing selected or the selection on an
 * empty slot, the last value the player typed: the rightmost filled slot
 * `typed` accepts (a member that carries slots over from the last row says
 * those were not typed). Backspacing is what makes the key work on a *full*
 * row, where the cursor rests on the submit position: the moment a typo is
 * most likely. Declines, returning `false`, when there is nothing to rub out.
 */
export function rubOut(
  row: WorkingRow,
  isReady: IsReady,
  typed: (slot: number) => boolean = () => true,
): boolean {
  const at = selectedSlot(row);
  let slot = at >= 0 && row.entries[at] !== 0 ? at : -1;
  for (let i = row.entries.length - 1; slot < 0 && i >= 0; i--) {
    if (row.entries[i] !== 0 && typed(i)) slot = i;
  }
  if (slot < 0) return false;
  setEntry(row, slot, 0, isReady);
  row.cursor.x = slot;
  row.cursor.visible = true;
  return true;
}
