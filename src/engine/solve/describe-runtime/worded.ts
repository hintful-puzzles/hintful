// What a compiled description reads of the word lists. A module of its own, as
// it brings their data with it: only a description that says `word(…)` or
// deals one imports it.

import { isGuess } from "../../generate/word-list/index.ts";

/** Whether `letters`, a = 1 to z = 26, spell a word a player may guess. */
export const spellsGuess = (letters: readonly number[]): boolean =>
  isGuess(String.fromCharCode(...letters.map((v) => 96 + v)));
