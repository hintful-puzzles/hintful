/** The gesture that holds a piece and carries it a square at a time
 * (`hold.ts`). */

import { drag } from "../../input/hint-gesture.ts";
import type { PositionState } from "../board.ts";
import { holdInput } from "../hold.ts";
import { type CarryingMove, onlyAxis } from "../journey.ts";
import type { NamedMove } from "../named-move.ts";
import type { AxisOf } from "../pieces.ts";
import type { Layers } from "../position-runtime.ts";
import {
  COMPILED_ALONE,
  type GestureGame,
  type GestureKind,
  SHOWS_NOTHING,
} from "./gesture.ts";

/** The one axis a carried piece goes along, by the rules. */
const axisOfCarried =
  <P extends Layers, M extends NamedMove, B, D extends string>(
    gesture: CarryingMove,
    { rulesOf, spaceOf }: GestureGame<P, M, B, D>,
  ): AxisOf =>
  (s, alone, hold) => {
    // The drawing is type-erased, as the registry holds it.
    const state = s as PositionState<P, B>;
    return onlyAxis(gesture, rulesOf(state), spaceOf(state), alone as P, hold);
  };

export const carriesGesture: GestureKind<CarryingMove> = {
  moves: (carrying) => ({ ...COMPILED_ALONE, carrying }),
  make: (gesture, game) => ({
    shown: { ...SHOWS_NOTHING, axisOf: axisOfCarried(gesture, game) },
    input: () => holdInput(gesture, game),
    // The press is on the piece's first cell, so the pointer lets go where
    // that cell lands.
    step:
      ({ middle }) =>
      (s, _ui, tileSize, m) => {
        if (!("hold" in m)) throw new Error("position: a hint makes one journey");
        return [drag(middle(s, tileSize, m.hold), middle(s, tileSize, m.to))];
      },
    press: null,
    secondary: false,
  }),
};
