/**
 * Shared builders for a game's on-screen keypad (`Game.requestKeys`).
 *
 * Upstream's `game_request_keys` returns `label = NULL` for keys whose text
 * derives from the button code (the digits and the `'\b'` clear key) and lets
 * the frontend's `button2label` resolve them. Here the label is resolved up
 * front: a digit/letter key carries its own character, and the clear key the
 * literal `"Clear"`, which the `puzzle-keys` icon map renders as the clear icon.
 */

import type { ValueFace } from "../contract/target-verbs.ts";
import type { KeyLabel } from "../contract/types.ts";
import { digitOf, isEraseKey, PENCIL_MODE_BUTTON, stripModifiers } from "./pointer.ts";

/** ASCII backspace — upstream's clear-key button code (`'\b'`). */
export const CLEAR_BUTTON = 8;

/** The clear key, labeled so `puzzle-keys` maps it to the clear icon. */
export const clearKey: KeyLabel = { button: CLEAR_BUTTON, label: "Clear" };

/** The Marks key, which toggles pencil mode, labeled so `puzzle-keys` maps it to
 * the marks icon. **The engine appends it to every note-taking game's keypad**
 * (`Midend.requestKeys`), which is a touch player's one visible way into the
 * mode; a game does not list it itself. */
export const pencilModeKey: KeyLabel = { button: PENCIL_MODE_BUTTON, label: "Marks" };

/**
 * Does a game take notes? The one definition, read off what a game **is** — a
 * `pencil` array on its board, or the collection's `pencilMode` flag on its
 * `Ui` — so the engine that offers the Marks key and the guard that checks it
 * cannot disagree about who is in the population.
 *
 * Two arms because neither alone is the shape. `pencil` is the spelling every
 * note-taking *board* uses; Loopy and Slant take notes with no such array
 * (their marks are edge and line states) and are known by the flag. Every game
 * either arm catches wants the key, so the union is exact rather than a
 * convenient over-reach, save a game whose notes are pressed with no mode
 * (`Game.notesWithoutMode`).
 *
 * **Deliberately not a game-declared boolean.** A declaration can be forgotten
 * by a new game and left behind by a changed one with nothing noticing, which
 * is exactly what happened while this was keyed on the *name* `pencilMode`:
 * Rome and Map carried notes with no key for their whole lives (docs/doctrine.md
 * § "One source of truth").
 */
export function takesNotes(
  state: unknown,
  ui: unknown,
  game: { readonly input?: { readonly notesWithoutMode?: true } },
): boolean {
  if (game.input?.notesWithoutMode === true) return false;
  if (hasPencilArray(state)) return true;
  return typeof (ui as { pencilMode?: unknown } | undefined)?.pencilMode === "boolean";
}

/**
 * The board arm of {@link takesNotes}: a `pencil` array, one set of symbols per
 * cell. A note there is written by typing a symbol, so on touch it needs the
 * keypad, where the flag arm's notes (Loopy's edges, Slant's lines) do not.
 */
export function hasPencilArray(state: unknown): boolean {
  const pencil = (state as { pencil?: ArrayLike<number> } | undefined)?.pencil;
  return !!pencil && typeof pencil.length === "number";
}

/** The key that types value `v` (1-based): `'1'..'9'`, then `'a','b',…`. */
export function digitKeyCode(v: number): number {
  return v <= 9 ? "1".charCodeAt(0) + (v - 1) : "a".charCodeAt(0) + (v - 10);
}

/** The value `button` types of `count` numbered from 1, by {@link digitKeyCode}
 * and with a letter in either case; 0 for a key that empties, `null` for any
 * other. */
export function typedKeyValue(button: number, count: number): number | null {
  if (isEraseKey(button)) return 0;
  const letter = String.fromCharCode(stripModifiers(button)).toLowerCase();
  const v = digitOf(button) ?? (/[a-z]/.test(letter) ? letter.charCodeAt(0) - 87 : 0);
  return v >= 1 && v <= count ? v : null;
}

/** The key of a value that is a color: painted in it, and labeled by the
 * character it sends. */
export const colorKey = (button: number, face: ValueFace): KeyLabel => ({
  button,
  label: String.fromCharCode(button),
  ...face,
});

/** A key a value, then the clear key, for the values a selected target takes
 * (`TargetVerbs.values`). */
export const valueKeys = (values: {
  readonly count: number;
  face?(value: number): ValueFace;
}): KeyLabel[] => [
  ...Array.from({ length: values.count }, (_, i) =>
    colorKey(digitKeyCode(i + 1), values.face?.(i + 1) ?? {}),
  ),
  clearKey,
];

/**
 * A keypad for typing a number of any length: `1`–`9`, then `0`, then the
 * clear key, which rubs out the last digit typed. For a game whose entries are
 * numbers past nine (Ascent), where one key per value would not do.
 */
export function numberKeys(): KeyLabel[] {
  const keys: KeyLabel[] = [];
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) {
    const button = String(n).charCodeAt(0);
    keys.push({ button, label: String(n) });
  }
  keys.push(clearKey);
  return keys;
}

/**
 * The alphabet as a typist's keyboard has it, in three rows (`KeyLabel.row`),
 * each key sending its capital letter. For a game that types words, whose
 * player looks for a letter where a keyboard keeps it; the game adds its own
 * keys to the rows, as a word game's Enter and Backspace flank the last.
 */
export function letterKeyboard(): KeyLabel[] {
  return ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].flatMap((letters, row) =>
    [...letters].map((label) => ({ button: label.charCodeAt(0), label, row })),
  );
}
