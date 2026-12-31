/** The gesture that aims a token: one way of eight (`aim-input.ts`), or, on a
 * tiled board, across a side of its tile (`side-aim-input.ts`). */

import { click } from "../../input/hint-gesture.ts";
import { type AimingMove, aimInput } from "../aim-input.ts";
import { binderOf } from "../named-move.ts";
import { sideAimInput, sideClick } from "../side-aim-input.ts";
import {
  COMPILED_ALONE,
  compiled,
  dragBetween,
  type GestureKind,
  SHOWS_NOTHING,
} from "./gesture.ts";

export const aimsGesture: GestureKind<AimingMove> = {
  moves: () => COMPILED_ALONE,
  make(gesture, { rulesOf, tiledOf }) {
    const { aim, toward } = gesture;
    const aimed = { shown: SHOWS_NOTHING, press: null, secondary: false };
    if (tiledOf !== null)
      return {
        ...aimed,
        input: () => sideAimInput(gesture, rulesOf, tiledOf),
        // A click beyond the side the token is aimed across.
        step: () => (s, _ui, tileSize, m) => {
          const made = compiled(m, "aim");
          const [at, way] = [binderOf(made, aim), binderOf(made, toward)];
          return [click(sideClick(tiledOf(s), tileSize, at, way))];
        },
      };
    return {
      ...aimed,
      input: ({ token = null }) => aimInput(gesture, rulesOf, token),
      // The press is on the token, and the pointer lets go on the neighbor it
      // goes to, which lies in the octant it is aimed.
      step: (drawing) => dragBetween(drawing, aim, toward, "aim"),
    };
  },
};
