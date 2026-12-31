/** A planning game's drawing of `tubes`: balls standing in them, or beads on
 * strings that hang (`tubes-draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import { FREE_NAMES } from "../../color/colors.ts";
import { MOST_COLORS } from "../colors-draw.ts";
import type { Layers } from "../position-runtime.ts";
import {
  newTubesDrawState,
  type OwnColors,
  redrawTubes,
  type TubesDraw,
  type TubesDrawState,
  tubesColors,
  tubesMoveTime,
} from "../tubes-draw.ts";
import {
  PREFERRED_TUBES_TILE,
  slotMiddle,
  tubeBoard,
  tubeCenter,
  tubesSize,
} from "../tubes-layout.ts";
import { type DrawingKind, type DrawnGame, SQUARES } from "./drawing.ts";

/** A ball as its color's letter, from `a`, and an empty slot a dot, the
 * mouths, or where strings are tied, on top. */
function tubesText(
  { tubes }: TubesDraw,
  w: number,
  h: number,
  position: Layers,
): string {
  const values = position[tubes.layer];
  return gridText(
    w,
    h,
    (x, y) => {
      const v = values[y * w + x];
      return v === 0 ? "." : String.fromCharCode(96 + v);
    },
    { finalNewline: false },
  );
}

/** The color each string is tied to, a column at a time, 0 for none; `null`
 * where the tubes do not hang. */
function ownColorsOf({ tubes }: TubesDraw, { viewsOf }: DrawnGame): OwnColors | null {
  const { hangs } = tubes;
  if (hangs === undefined) return null;
  return (s) => {
    const { board, position } = s;
    const own = viewsOf?.(s)[hangs];
    if (own === undefined) throw new Error(`position: strings, and no view ${hangs}`);
    const colors = new Array<number>(board.w).fill(0);
    for (let v = 1; v <= MOST_COLORS; v++)
      for (const c of own(position, v)) colors[c % board.w] = v;
    return colors;
  };
}

export const tubesDrawing: DrawingKind<TubesDraw, TubesDrawState> = (draw, game) => {
  const ownColors = ownColorsOf(draw, game);
  return {
    // A pour flies from its tube to the other.
    moveTime: (board, was, now) => tubesMoveTime(draw, ownColors, board, was, now),
    colors: tubesColors,
    newDrawState: newTubesDrawState,
    redraw: (dr, ds, frame) => redrawTubes(draw, ownColors, dr, ds, frame),
    text: ({ board: { w, h }, position }) => tubesText(draw, w, h, position),
    size: (p, tileSize) => tubesSize(tubeBoard(draw, p), tileSize),
    preferredTile: PREFERRED_TUBES_TILE,
    callouts: {},
    middle(s, tileSize, cell) {
      const board = tubeBoard(draw, s.board);
      // A run is taken from a string at one of its beads.
      return board.hangs === true
        ? slotMiddle(board, tileSize, cell)
        : tubeCenter(board, tileSize, cell % board.w);
    },
    targets: null,
    speech: { ...SQUARES, value: (v) => FREE_NAMES[v - 1] },
    ...(ownColors === null ? {} : { ownColors }),
  };
};
