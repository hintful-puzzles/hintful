/** What a board of shapes keeps in the `Ui`. */

import type { Point } from "../../contract/types.ts";
import { modeSlot } from "../slot.ts";
import type { Laying } from "./laying.ts";

interface ShapingUi {
  /** The shape picked, by its place in `Laying.letters`, or -1 for none. */
  picked: number;
  /** The way each shape lies when it is laid, its place in `Laying.ways`. */
  ways: number[];
  /** While the picked shape's letter is drawn over squares, those passed, and
   * where the pointer was last, in the board's pixels; or, on a board that
   * takes no letters, the square of a piece pressed to be taken up. */
  stroke: { readonly path: number[]; last: Point } | null;
  /** While the picked shape is held to be laid, where its middle is, in
   * squares from the grid's corner. */
  held: Point | null;
}

export const shapingUi = modeSlot<ShapingUi>("shaping");

export const newShapingUi = ({ ways }: Laying): ShapingUi => ({
  picked: -1,
  ways: ways.map(() => 0),
  stroke: null,
  held: null,
});
