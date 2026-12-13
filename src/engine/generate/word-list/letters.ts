/** A board's letters as numbers, apart from the word list, so that reading one
 * brings no words with it. */

/** A letter, 1 for a to 26 for z, as a lowercase character. */
export const letterChar = (letter: number): string => String.fromCharCode(96 + letter);
