/** The gesture that puts a point anywhere (`points-input.ts`). */

import { drag } from "../../input/hint-gesture.ts";
import { POINTS, type PointGesture, pointMove, pointsInput } from "../points-input.ts";
import { COMPILED_ALONE, type GestureKind, SHOWS_NOTHING } from "./gesture.ts";

export const putsGesture: GestureKind<PointGesture> = {
  moves: () => COMPILED_ALONE,
  make(gesture, _game) {
    const puts = pointMove(gesture);
    return {
      shown: { ...SHOWS_NOTHING, puts: ({ move }) => puts.read(move as object) },
      input({ points }) {
        // The compiler holds points to be put where they are drawn.
        if (points === undefined) throw new Error("position: a point, and none drawn");
        return pointsInput(gesture, { points });
      },
      // Grab the point and drop it on its spot.
      step:
        ({ middle }) =>
        (s, _ui, tileSize, m) => {
          const put = puts.read(m);
          if (put === null) throw new Error("position: a hint puts one point");
          const { x, y, d } = put.to;
          const to = { x: (x * tileSize) / d, y: (y * tileSize) / d };
          return [drag(middle(s, tileSize, put.point), to)];
        },
      press: null,
      secondary: false,
      puts,
      snaps: (ui) => POINTS.of(ui).snap,
    };
  },
};
