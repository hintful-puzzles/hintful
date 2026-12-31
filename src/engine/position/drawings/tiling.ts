/** A planning game's drawing of a `tiling`, a solid rolling over it
 * (`tiling-draw.ts`). */

import { newPositionDrawState, PREFERRED_TILE_SIZE } from "../render.ts";
import { tilingLayout } from "../tiling.ts";
import {
  redrawTiling,
  type TilingDraw,
  tilingColors,
  tilingMoveTime,
} from "../tiling-draw.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

export const tilingDrawing: DrawingKind<TilingDraw> = (draw, game) => {
  const { tiled } = game;
  // The compiler holds a drawn tiling to a tiled board.
  if (tiled === null) throw new Error("position: a tiling drawn, and no tiles");
  return {
    // A hint's press is beyond the side aimed across, which the aim says.
    middle: onGrid(game).middle,
    // The solid rolls across each side it crosses.
    moveTime: (_, was, now, _dir, via) => tilingMoveTime(draw, was, now, via),
    colors: tilingColors,
    newDrawState: newPositionDrawState,
    redraw: (dr, ds, frame) => redrawTiling(draw, tiled.of, dr, ds, frame),
    text: () => null,
    size: (p, tileSize) => tilingLayout(tiled.by(p), tileSize).size,
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: {},
    targets: null,
    speech: SQUARES,
  };
};
