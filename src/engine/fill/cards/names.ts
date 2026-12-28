/** What a board of cards (`play.cards`) calls its letters and stones, in its
 * hint, its prompts and on the board alike. */

import { letterOf, type Stone, valueShown } from "./cards.ts";

export const letterName = (x: number): string => String.fromCharCode(65 + x);

/** A stone by its color's name and its letter: "black A". */
export const stoneName = (s: Stone, color: (value: number) => string): string =>
  `${color(valueShown(s))} ${letterName(letterOf(s))}`;
