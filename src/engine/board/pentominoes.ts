/** The twelve pentominoes (`polyominoes.ts`). */

import {
  type Lying,
  type Polyominoes,
  polyominoes,
  polyominoOf,
} from "./polyominoes.ts";

/** The letter each is known by (Golomb's), in the order they are numbered. */
export const PENTOMINO_LETTERS = "FILNPTUVWXYZ";

export const PENTOMINOES: Polyominoes = polyominoes(PENTOMINO_LETTERS, [
  [".##", "##.", ".#."],
  ["#", "#", "#", "#", "#"],
  ["#.", "#.", "#.", "##"],
  [".#", ".#", "##", "#."],
  ["##", "##", "#."],
  ["###", ".#.", ".#."],
  ["#.#", "###"],
  ["#..", "#..", "###"],
  ["#..", "##.", ".##"],
  [".#.", "###", ".#."],
  [".#", "##", ".#", ".#"],
  ["##.", ".#.", ".##"],
]);

export const PENTOMINO_LYINGS: readonly Lying[] = PENTOMINOES.lyings;

/** Which pentomino `cells`, on a grid `w` wide, are; -1 where they are none. */
export const pentominoOf = (w: number, cells: readonly number[]): number =>
  polyominoOf(PENTOMINOES, w, cells);
