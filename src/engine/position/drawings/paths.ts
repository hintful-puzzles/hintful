/** A planning game's drawing of `paths` (`path-draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import { CELL, type MarkKind, whole } from "../../contract/hint-words.ts";
import { pathsColors } from "../path-art.ts";
import {
  leaveTime,
  newPathsDrawState,
  type PathsDraw,
  redrawPaths,
} from "../path-draw.ts";
import { pathLetter } from "../paths.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

export const pathsDrawing: DrawingKind<PathsDraw> = (draw, game) => {
  const { paths } = draw;
  return {
    ...onGrid(game),
    moveTime: (_board, _was, _now, _dir, via) => leaveTime(via),
    colors: pathsColors,
    newDrawState: newPathsDrawState,
    redraw: (dr, ds, frame) => redrawPaths(draw, dr, ds, frame),
    /** Each of a path's cells is the letter its desc has. */
    text: ({ board: { w, h }, position }) =>
      gridText(w, h, (x, y) => {
        const c = y * w + x;
        return position[paths.paths][c] === 0 ? "." : pathLetter(paths, position, c);
      }),
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: {},
    targets: null,
    // A reference names one path, over all its cells.
    speech: { ...SQUARES, kind: whole(CELL) as MarkKind<unknown>, noun: paths.paths },
  };
};
