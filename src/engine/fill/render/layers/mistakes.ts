/** The cells Check & Save found wrong, each drawn with `drawMistake`, on a
 * raised value's top where the value stands (`three-d.ts`). A link it found
 * wrong is the link's own (`links.ts`), and so is a tie (`ties.ts`), and a
 * slot of a board of features (`features.ts`), which then takes no
 * outline. */

import type { FillMistake } from "../../answer.ts";
import { FEATURE_WRONG_SHIFT, MISTAKE } from "../tile-word.ts";

/** Into the tile words `word`, and the edge words `edgeWord` where a slot
 * says it, the cells Check & Save found wrong. */
export function addMistakes(
  word: Int32Array,
  edgeWord: Int32Array,
  mistakes: readonly FillMistake[],
): void {
  for (const m of mistakes)
    if (m.slots !== undefined) edgeWord[m.cell] |= m.slots << FEATURE_WRONG_SHIFT;
    else if (m.kind !== "mark" && m.kind !== "tie" && m.kind !== "square")
      word[m.cell] |= MISTAKE;
}
