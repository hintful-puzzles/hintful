/**
 * An extra's input on a board whose lines are drawn from square to square
 * (`trace/input.ts`): what a click on a square marks there. What
 * `button-extra.ts` is to a board of buttons.
 */

import type { EdgeLayout } from "../board/square-edges.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import type { MarkedSquares } from "../mechanics/line-drawing.ts";
import type { FillBoard } from "./board.ts";
import type { Edit } from "./edit.ts";

export interface TracedMarks extends MarkedSquares<FillBoard, Edit> {
  /** The clicks that make the marks of a hint's step, `move`. */
  clicks(b: FillBoard, move: Edit, layout: EdgeLayout): readonly PointerAction[];
}
