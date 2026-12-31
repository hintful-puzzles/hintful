/** Whether the values an extra's marks leave the squares (`BoardPart.allows`)
 * hold of a whole answer, by the compiled checks that read them. */

import type { FillBoard, FillModule } from "./board.ts";
import { spaceOf } from "./space.ts";

/** Whether `masks`, the values each square may still have, hold of the whole
 * answer `g`. */
export function masksHold(
  module: FillModule,
  board: FillBoard,
  g: Int16Array,
  masks: Uint8Array,
): boolean {
  const { marksHold } = module;
  if (marksHold === undefined) throw new Error("fill: no marksHold to read the marks");
  return marksHold(g, spaceOf(module, board), board.dealt, board.variations, masks);
}
