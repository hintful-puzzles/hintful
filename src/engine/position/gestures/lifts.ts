/** The gesture that lifts a piece from a cell to a cell (`carry-input.ts`). */

import { click } from "../../input/hint-gesture.ts";
import { LIFT, liftInput } from "../carry-input.ts";
import type { LiftingMove } from "../input.ts";
import { binderOf } from "../named-move.ts";
import {
  COMPILED_ALONE,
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
      return (s, ui, tileSize, m) => {
        const tap = (cell: number) => click(drawing.middle(s, tileSize, cell));
        // A press with a piece in hand puts that one down, so it goes back
        // first.
        const { lifted = null } = LIFT.peek(ui);
        const back = lifted === null ? [] : [tap(lifted.from)];
        const played =
          takes !== undefined && "move" in m && m.move === takes.move
            ? [tap(binderOf(m, from))]
            : dragBetween(drawing, from, to, "lift")(s, ui, tileSize, m);
        return [...back, ...played];
      };
    },
    press: null,
    secondary: false,
  }),
};
