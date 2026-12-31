/** A planning game's drawing of `cells`: kinds of square by painter, with a
 * token on them (`cells-draw.ts`). */

import {
  type CellsDraw,
  cellsColors,
  cellsMoveTime,
  cellsText,
  newCellsDrawState,
  PREFERRED_CELLS_TILE,
  redrawCells,
  traveling,
} from "../cells-draw.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

export const cellsDrawing: DrawingKind<CellsDraw> = (draw, game) => {
  const { layers, mover, pushes } = draw.cells;
  const travelOf = traveling(draw, game.rulesOn);
  return {
    ...onGrid(game),
    // The token travels from its square to its new one.
    moveTime: (board, was, now, dir) => cellsMoveTime(travelOf, board, was, now, dir),
    colors: cellsColors,
    newDrawState: newCellsDrawState,
    redraw: (dr, ds, frame) => redrawCells(draw, travelOf, game.lost, dr, ds, frame),
    text: ({ board: { w, h }, position }, lost) =>
      cellsText(draw, w, h, position, lost),
    preferredTile: PREFERRED_CELLS_TILE,
    callouts: {},
    targets: null,
    speech: { ...SQUARES, ...(pushes === undefined ? {} : { pairs: pushes }) },
    ...(mover === null ? {} : { token: mover }),
    /** The gems it shows. */
    left: (position) =>
      layers.reduce(
        (n, { layer, painters }) =>
          n + Array.from(position[layer]).filter((v) => painters[v] === "gem").length,
        0,
      ),
  };
};
