/** The marks on the squares beside an answer on the edges (`play.squares`):
 * `state.ts` says what one is, `input.ts` and `trace.ts` take the presses that
 * make it, `targets.ts` says what is aimed at, and `draw.ts` draws it. */

import { CLEAR, HELD_SQUARE, RULED_OUT, SHADED } from "../../color/palette.ts";
import type { FillExtra } from "../extra.ts";
import { bedOf, drawAsked, packSquares, paintSquare } from "./draw.ts";
import { squareInput, squaresUi } from "./input.ts";
import { squareSlot } from "./state.ts";
import { squareTargets } from "./targets.ts";
import { squareMarks } from "./trace.ts";

export const squares: FillExtra = {
  has: (play) => play.squares !== undefined,
  // Where the lines are drawn from square to square, their input keeps the press.
  start: (ui, play) => {
    if (play.trace === undefined) squaresUi.put(ui, { press: null });
  },
  // Where a square of no line is shaded, the shading games' pair.
  colors: ({ squares }) => ({
    marks: squares?.paint === "shade" ? [CLEAR, SHADED] : [HELD_SQUARE, RULED_OUT],
  }),
  printed: ({ squares, secondary }) =>
    squares?.paint === undefined
      ? null
      : (b, c) => (squareSlot.of(b)[c] === secondary ? "##" : null),
  pressed: { input: squareInput, targets: squareTargets },
  traced: squareMarks,
  drawn: ({ module, play, play: { squares: own = {} } }) => ({
    inTiles: {
      place: "mark",
      pack: (into, seen) => packSquares(module, play, into, seen),
      bed: bedOf,
      paint: (word, pal, frame) => paintSquare(own, word, pal, frame),
    },
    inRing: (value) =>
      value !== play.secondary
        ? null
        : (dr, tile, ink) => drawAsked(own, dr, tile, ink),
  }),
};
