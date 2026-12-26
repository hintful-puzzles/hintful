/** The five tetrominoes (`polyominoes.ts`), a shape and its mirror image one. */

import { type Polyominoes, polyominoes } from "./polyominoes.ts";

export const TETROMINOES: Polyominoes = polyominoes("ILOST", [
  ["#", "#", "#", "#"],
  ["#.", "#.", "##"],
  ["##", "##"],
  [".##", "##."],
  ["###", ".#."],
]);
