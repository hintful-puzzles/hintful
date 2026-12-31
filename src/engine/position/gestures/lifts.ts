/** The gesture that lifts a piece from a cell to a cell (`carry-input.ts`). */

import { click } from "../../input/hint-gesture.ts";
import { liftInput } from "../carry-input.ts";
import type { LiftingMove } from "../input.ts";
import {
  COMPILED_ALONE,
  cellOf,
  dragBetween,
  type GestureKind,
  SHOWS_NOTHING,
} from "./gesture.ts";

export const liftsGesture: GestureKind<LiftingMove> = {
  moves: () => COMPILED_ALONE,
  make: (gesture, { rulesOf }) => ({
    shown: SHOWS_NOTHING,
    input: ({ pressed = null, ownColors = null }) =>
      liftInput(gesture, rulesOf, { along: pressed, ownColors }),
    /** The press is on the source, and the pointer lets go on the target; a
     * move that takes the piece away is a tap on it. */
    step(drawing) {
      const { from, to, takes } = gesture;
      return (s, ui, tileSize, m) =>
        takes !== undefined && "move" in m && m.move === takes.move
          ? [click(drawing.middle(s, tileSize, cellOf(m, from)))]
          : dragBetween(drawing, from, to, "lift")(s, ui, tileSize, m);
    },
    press: null,
    secondary: false,
  }),
};
