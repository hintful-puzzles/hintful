/** A planning game's drawing of `pieces` of several cells (`../pieces.ts`). */

import { boxedGridText } from "../../board/grid-text.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { CELL, whole } from "../../contract/hint-words.ts";
import { GATED } from "../../contract/sections.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import {
  newPiecesDrawState,
  type PiecesDraw,
  piecesColors,
  piecesScheme,
  redrawPieces,
} from "../pieces.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

/** Each cell filled as what stands on it, `*` the main piece, `%` another,
 * `#` a wall, with a rule wherever two pieces, or a piece, the wall and the
 * floor, meet (upstream slide.c's `board_text_format`). */
function piecesText(
  { pieces: { layer, main, wall } }: PiecesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const FLOOR = 0;
  const WALL = -1;
  const OUTSIDE = -2;
  /** The piece at `(x, y)`, or which of the others is there. */
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return OUTSIDE;
    const c = y * w + x;
    if (position[layer][c] !== 0) return position[layer][c];
    return wall !== undefined && position[wall][c] === 1 ? WALL : FLOOR;
  };
  const fill = (v: number): string =>
    v === FLOOR ? " " : v === WALL ? "#" : v === main ? "*" : "%";
  return boxedGridText(w, h, {
    cell: (x, y) => fill(at(x, y)),
    left: (x, y) => (at(x - 1, y) === at(x, y) ? fill(at(x, y)) : "|"),
    top: (x, y) => (at(x, y - 1) === at(x, y) ? fill(at(x, y)) : "-"),
    corner: (x, y) => {
      const [nw, sw] = [at(x - 1, y - 1), at(x - 1, y)];
      const [ne, se] = [at(x, y - 1), at(x, y)];
      if (nw === sw && ne === se) return nw === ne ? fill(nw) : "|";
      return nw === ne && sw === se ? "-" : "+";
    },
  });
}

export const piecesDrawing: DrawingKind<PiecesDraw> = (draw, game) => ({
  ...onGrid(game),
  // The hold has shown the piece on its way.
  moveTime: () => 0,
  paletteScheme: piecesScheme,
  colors: piecesColors,
  newDrawState: newPiecesDrawState,
  redraw: (dr, ds, frame) => redrawPieces(draw, game.axisOf, dr, ds, frame),
  text: ({ board: { w, h }, position }) => piecesText(draw, w, h, position),
  preferredTile: PREFERRED_TILE_SIZE,
  callouts: {},
  targets: null,
  // A reference names one piece, over all its cells.
  speech: {
    ...SQUARES,
    kind: whole(CELL) as MarkKind<unknown>,
    noun: draw.pieces.layer,
  },
  ...(draw.pieces.gate === undefined ? {} : { unturned: GATED }),
});
