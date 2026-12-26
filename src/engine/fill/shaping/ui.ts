/** What a board of shapes keeps in the `Ui`. */

import type { Point } from "../../contract/types.ts";
import { modeSlot } from "../slot.ts";
import { WAYS } from "./lay.ts";

interface ShapingUi {
  /** The shape picked, by its number, or -1 where a press draws borders. */
  picked: number;
  /** The way each shape lies when it is laid, its place in `WAYS`. */
  ways: number[];
  /** While the picked shape's letter is drawn over squares, those passed, and
   * where the pointer was last, in the board's pixels. */
  stroke: { readonly path: number[]; last: Point } | null;
  /** While the picked shape is held to be laid, where its middle is, in
   * squares from the grid's corner. */
  held: Point | null;
}

export const shapingUi = modeSlot<ShapingUi>("shaping");

export const newShapingUi = (): ShapingUi => ({
  picked: -1,
  ways: WAYS.map(() => 0),
  stroke: null,
  held: null,
});
