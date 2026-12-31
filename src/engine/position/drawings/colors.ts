/** A planning game's drawing of `colors`: a square each, with lines between
 * unlike ones (`colors-draw.ts`), or like ones joined (`joined-draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import {
  type ColorsDraw,
  colorsColors,
  colorWordOf,
  MOST_COLORS,
  redrawColors,
} from "../colors-draw.ts";
import {
  type JoinedDrawState,
  joinedColors,
  joinedSize,
  newJoinedDrawState,
  redrawJoined,
} from "../joined-draw.ts";
import { newPositionDrawState, PREFERRED_TILE_SIZE } from "../render.ts";
import { type Drawing, type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

export const colorsDrawing: DrawingKind<ColorsDraw> = (draw, game) => {
  const { colors } = draw;
  const { waveSource, lost } = game;
  const joined: Pick<
    Drawing<JoinedDrawState>,
    "size" | "colors" | "newDrawState" | "redraw"
  > = {
    size: joinedSize,
    colors: joinedColors,
    newDrawState: newJoinedDrawState,
    redraw: (dr, ds, frame) => redrawJoined(colors, waveSource, lost, dr, ds, frame),
  };
  return {
    ...onGrid(game),
    // A square takes its new color at once, as a fill does on paper.
    moveTime: () => 0,
    ...(colors.bounds === "joined"
      ? joined
      : {
          colors: colorsColors,
          newDrawState: newPositionDrawState,
          redraw: (dr, ds, frame) => redrawColors(draw, waveSource, dr, ds, frame),
        }),
    text: ({ board: { w, h }, position }) =>
      gridText(w, h, (x, y) => String(position[colors.layer][y * w + x])),
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: {},
    targets: null,
    speech: { ...SQUARES, value: colorWordOf(draw) },
    // Past the last color a slot is the hint's. The compiler holds a layer of
    // colors to free values the ID writes.
    checkColors(bounds) {
      if (
        bounds()[colors.layer][1] - (colors.empty === undefined ? 0 : 1) >=
        MOST_COLORS
      )
        throw new Error(`position: more values than the ${MOST_COLORS} colors`);
    },
  };
};
