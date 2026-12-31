/** A planning game's drawing of hooked `ropes` (`hooked-ropes/draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import {
  MOST_ROPES,
  newRopesDrawState,
  ROPE_TIME,
  type RopesDraw,
  type RopesDrawState,
  redrawRopes,
  ropesColors,
} from "../hooked-ropes/draw.ts";
import { taskOf } from "../hooked-ropes/layers.ts";
import { SETTLE_TIME } from "../hooked-ropes/picture.ts";
import { ropeAt } from "../hooked-ropes/press.ts";
import type { Layers } from "../position-runtime.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import { type DrawingKind, onGrid, SQUARES } from "./drawing.ts";

/** A peg as its rope's letter, from `a`, and an empty hole a dot; where ropes
 * have sockets, a socket's rope after it as a capital; and where ends are fixed,
 * a star after one. A space splits holes of more than one character. */
function ropesText(
  { ropes }: RopesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const pegs = position[ropes.pegs];
  const { homes } = taskOf(ropes, position);
  const fixed = ropes.fixed === undefined ? [] : [...position[ropes.fixed]];
  const holds = fixed.some((v) => v === 1);
  const hole = (c: number): string => {
    const v = pegs[c];
    const peg = v === 0 ? "." : String.fromCharCode(97 + ((v - 1) >> 1));
    const home = homes?.[c] ?? -1;
    const socket = home < 0 ? " " : String.fromCharCode(65 + home);
    return `${peg}${homes === null ? "" : socket}${holds ? (fixed[c] === 1 ? "*" : " ") : ""}`;
  };
  const across = homes === null && !holds ? "" : " ";
  return gridText(w, h, (x, y) => hole(y * w + x), { across });
}

export const ropesDrawing: DrawingKind<RopesDraw, RopesDrawState> = (draw, game) => ({
  ...onGrid(game),
  moveTime: () => ROPE_TIME,
  returnTime: SETTLE_TIME,
  colors: ropesColors,
  newDrawState: newRopesDrawState,
  redraw: (dr, ds, frame) => redrawRopes(draw, dr, ds, frame),
  text: ({ board: { w, h }, position }) => ropesText(draw, w, h, position),
  preferredTile: PREFERRED_TILE_SIZE,
  callouts: {},
  targets: null,
  speech: SQUARES,
  pressed: ropeAt(draw),
  checkColors(bounds) {
    if (bounds()[draw.ropes.pegs][1] > 2 * MOST_ROPES)
      throw new Error(`position: more ropes than the ${MOST_ROPES} colors`);
  },
});
