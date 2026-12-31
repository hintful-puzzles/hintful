/** A planning game's drawing of `discs` (`discs-draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import {
  type DiscsDraw,
  type DiscsDrawState,
  discsColors,
  newDiscsDrawState,
  numberedDiscsColors,
  redrawDiscs,
} from "../discs-draw.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

/** Numbers in columns, a dot where a square is empty. */
function numbersText(
  values: ArrayLike<number>,
  hole: number,
  w: number,
  h: number,
): string {
  const text = Array.from(values, (v) => (v === hole ? "." : String(v)));
  const wide = Math.max(...text.map((t) => t.length));
  return gridText(w, h, (x, y) => text[y * w + x].padStart(wide), { across: " " });
}

export const discsDrawing: DrawingKind<DiscsDraw, DiscsDrawState> = (draw, game) => {
  const { layer, hole, numbered, jumps } = draw.discs;
  return {
    ...onGrid(game),
    // A piece is on its way by the hand that drags it, or not at all.
    moveTime: () => 0,
    colors: numbered === true ? numberedDiscsColors : discsColors,
    newDrawState: newDiscsDrawState,
    redraw: (dr, ds, frame) => redrawDiscs(draw, dr, ds, frame),
    text: ({ board: { w, h }, position }) =>
      numbered === true
        ? numbersText(position[layer], hole, w, h)
        : gridText(w, h, (x, y) => String(position[layer][y * w + x])),
    preferredTile: PREFERRED_TILE_SIZE,
    callouts: {},
    targets: null,
    speech: { ...SQUARES, ...(jumps === undefined ? {} : { pairs: jumps }) },
  };
};
