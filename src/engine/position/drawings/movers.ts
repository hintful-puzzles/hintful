/** A planning game's drawing of `movers` among walls (`movers-draw.ts`). */

import { FREE_NAMES } from "../../color/colors.ts";
import {
  type MoversDraw,
  moversColors,
  moversMoveTime,
  moversText,
  newMoversDrawState,
  redrawMovers,
} from "../movers-draw.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

export const moversDrawing: DrawingKind<MoversDraw> = (draw, game) => ({
  ...onGrid(game),
  // The mover crosses each square on its way.
  moveTime: (board, was, now) => moversMoveTime(draw, board, was, now),
  colors: moversColors,
  newDrawState: newMoversDrawState,
  redraw: (dr, ds, frame) => redrawMovers(draw, dr, ds, frame),
  text: ({ board: { w, h }, position }) => moversText(draw, w, h, position),
  preferredTile: PREFERRED_TILE_SIZE,
  callouts: {},
  targets: null,
  speech: { ...SQUARES, value: (v) => FREE_NAMES[v - 1] },
});
