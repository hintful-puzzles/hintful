/** The gesture that picks two cards and a button (`pick-input.ts`). */

import { newCursor } from "../../input/pointer.ts";
import type { Drawing } from "../drawings/drawing.ts";
import { PICK, type PickingMove, pickGesture, pickInput } from "../pick-input.ts";
import {
  COMPILED_ALONE,
  compiled,
  type GestureKind,
  SHOWS_NOTHING,
} from "./gesture.ts";

/** Where a board of cards lays them and the buttons. */
function laidOut({ targets }: Drawing): NonNullable<Drawing["targets"]> {
  // The compiler holds a pick to a board of cards, which lays its buttons.
  if (targets === null) throw new Error("position: a pick, and no cards");
  return targets;
}

export const picksGesture: GestureKind<PickingMove> = {
  moves: () => COMPILED_ALONE,
  make: (gesture, { rulesOf, rulesOnBoard }) => ({
    shown: {
      ...SHOWS_NOTHING,
      picking: {
        gesture,
        // The drawing is type-erased, as the registry holds it.
        rulesOn: (board) => rulesOnBoard(board as Parameters<typeof rulesOnBoard>[0]),
      },
    },
    input: (drawing) => pickInput(gesture, rulesOf, laidOut(drawing)),
    // The taps from the pick as it stands.
    step(drawing) {
      const targets = laidOut(drawing);
      return (s, ui, tileSize, m) =>
        pickGesture(gesture, compiled(m, "pick"), PICK.of(ui).pick, (t) =>
          targets.pointAt(s, { tileSize }, t, { cursor: newCursor() }),
        );
    },
    press: null,
    secondary: false,
    buttons: gesture.buttons.map(({ move }) => move),
  }),
};
