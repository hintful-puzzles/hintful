/** A planning game's drawing of `tiles`: numbered tiles (`tiles.ts`), or, where
 * the game's gesture turns blocks of them, those (`block-draw.ts`). */

import { gridText } from "../../board/grid-text.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { byIndex, drawnAs } from "../../hint/callouts.ts";
import {
  blockColors,
  blockKind,
  redrawBlocks,
  sideOf,
  turnTime,
} from "../block-draw.ts";
import { SLIDE_TIME } from "../line-draw.ts";
import { PREFERRED_TILE_SIZE } from "../render.ts";
import {
  newTilesDrawState,
  pieceKind,
  redrawTiles,
  type TilesDraw,
  tilesColors,
} from "../tiles.ts";
import {
  byCell,
  type Drawing,
  type DrawingKind,
  type DrawnGame,
  type DrawnState,
  onGrid,
  SQUARES,
} from "./drawing.ts";

/** Which way a tile's top faces, a quarter turn to the left at a time. */
const ARROWS = "^<v>";

/** Each tile's number, in columns, the hole blank, and where tiles are turned,
 * an arrow after each the way its top faces (upstream twiddle.c's, where there
 * are four ways), else its letter. */
const tilesText =
  ({ tiles: { layer, hole } }: TilesDraw, { turnedOf }: DrawnGame): Drawing["text"] =>
  ({ board, position }) => {
    const { w, h } = board;
    const turned = turnedOf(layer, board);
    const text = Array.from(position[layer], (v) => (v === hole ? "" : String(v)));
    const wide = Math.max(...text.map((t) => t.length));
    const faces =
      turned === null ? null : turned.letters.length === 4 ? ARROWS : turned.letters;
    const faced = (c: number): string =>
      faces === null || turned === null ? "" : faces[position[turned.layer][c]];
    return gridText(w, h, (x, y) => text[y * w + x].padStart(wide) + faced(y * w + x), {
      across: " ",
      finalNewline: false,
    });
  };

export const tilesDrawing: DrawingKind<TilesDraw> = (draw, game) => {
  const { layer } = draw.tiles;
  const board = {
    ...onGrid(game),
    newDrawState: newTilesDrawState,
    text: tilesText(draw, game),
    preferredTile: PREFERRED_TILE_SIZE,
    targets: null,
  };
  if (game.blocks !== null) {
    const blocks = {
      ...game.blocks,
      turnedOf: (on: DrawnState["board"]) => game.turnedOf(layer, on),
    };
    return {
      ...board,
      moveTime: (on) => turnTime(sideOf(blocks, on)),
      colors: blockColors,
      redraw: (dr, ds, frame) => redrawBlocks(draw, blocks, dr, ds, frame),
      callouts: { cell: byIndex(blockKind(draw)) },
      speech: byCell(blockKind(draw)),
    };
  }
  const { sliding } = game;
  // A mark names the tile that stands on the cell.
  const tileOn = (s: DrawnState, c: number): number => s.position[layer][c];
  return {
    ...board,
    moveTime: () => SLIDE_TIME,
    colors: tilesColors,
    redraw: (dr, ds, frame) => redrawTiles(draw, dr, ds, frame, sliding),
    callouts: { cell: drawnAs(pieceKind(draw), (c, s: DrawnState) => tileOn(s, c)) },
    speech: {
      ...SQUARES,
      kind: pieceKind(draw) as MarkKind<unknown>,
      at: tileOn,
      follows: true,
    },
  };
};
