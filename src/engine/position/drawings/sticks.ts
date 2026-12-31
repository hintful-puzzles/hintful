/** A planning game's drawing of a pile of `sticks` (`sticks-draw.ts`). */

import { PREFERRED_TILE_SIZE } from "../render.ts";
import { dotChain, sticksOf } from "../sticks.ts";
import {
  DOT,
  newSticksDrawState,
  redrawSticks,
  type SticksDraw,
  sticksColors,
  sticksMoveTime,
  sticksScheme,
  sticksSize,
} from "../sticks-draw.ts";
import { stickPoint, sticksGeometry } from "../sticks-input.ts";
import { type DrawingKind, SQUARES } from "./drawing.ts";

export const sticksDrawing: DrawingKind<SticksDraw> = (draw, { noun }) => {
  const { ends, present, dots } = draw.sticks;
  return {
    // The sticks of a line leave one after another.
    moveTime: (_board, _was, _now, _dir, via) => sticksMoveTime(via),
    paletteScheme: sticksScheme,
    colors: sticksColors,
    newDrawState: newSticksDrawState,
    redraw: (dr, ds, frame) => redrawSticks(draw, dr, ds, frame),
    text: () => null,
    size: ({ w, h }, tileSize) => sticksSize(draw, w * h, tileSize),
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: {},
    middle: (s, tileSize, i) => stickPoint(draw.sticks, s, tileSize, i),
    targets: sticksGeometry(draw, noun ?? "stick"),
    speech: {
      ...SQUARES,
      // A dot is named by its piece's cell, and drawn where it lies on the
      // piece the step rings.
      ...(dots === true
        ? {
            links: {
              kind: DOT,
              between: (s, from, to) =>
                dotChain(sticksOf(s.position, ends), s.position[present], from, to),
            },
          }
        : {}),
    },
  };
};
