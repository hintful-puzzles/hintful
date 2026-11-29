/** How a planning game looks, by what its description draws: a pair
 * (`render.ts`), tiles (`tiles.ts`), pieces (`pieces.ts`) or paths
 * (`path-draw.ts`). */

import type { Frame, GameDrawing } from "../contract/game.ts";
import type { Color, PaletteScheme, Size } from "../contract/types.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
import { pathsColors } from "./path-art.ts";
import {
  LEAVE_TIME,
  newPathsDrawState,
  type PathsDraw,
  redrawPaths,
} from "./path-draw.ts";
import {
  newPiecesDrawState,
  type PiecesDraw,
  piecesColors,
  piecesScheme,
  redrawPieces,
} from "./pieces.ts";
import {
  CHANGE_TIME,
  newPositionDrawState,
  type PairDraw,
  type PositionDrawState,
  positionColors,
  redrawPosition,
} from "./render.ts";
import {
  newTilesDrawState,
  redrawTiles,
  SLIDE_TIME,
  type SlidingLines,
  type TilesDraw,
  tilesColors,
  tilesScheme,
} from "./tiles.ts";
import type { Wait } from "./waits.ts";

/** What a planning game draws. */
export type PositionDraw = PairDraw | TilesDraw | PiecesDraw | PathsDraw;

/** What differs between the ways a planning game is drawn. */
interface PositionLook {
  /** How long a move takes to show. */
  readonly moveTime: number;
  readonly paletteScheme?: Partial<PaletteScheme>;
  colors(background: Color): Color[];
  newDrawState(size: Size, tileSize: number): PositionDrawState;
  redraw<P extends Layers, B, M>(
    dr: GameDrawing,
    ds: PositionDrawState,
    frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
  ): void;
}

/** How `draw` looks, on a board whose lines `sliding` says slide, where they
 * do: they are drawn on a board of tiles alone. */
export function lookOf(
  draw: PositionDraw,
  sliding: SlidingLines | null = null,
): PositionLook {
  if ("tiles" in draw)
    return {
      moveTime: SLIDE_TIME,
      paletteScheme: tilesScheme,
      colors: tilesColors,
      newDrawState: newTilesDrawState,
      redraw: (dr, ds, frame) => redrawTiles(draw, dr, ds, frame, sliding),
    };
  if ("pieces" in draw)
    return {
      // The hold has shown the piece on its way.
      moveTime: 0,
      paletteScheme: piecesScheme,
      colors: piecesColors,
      newDrawState: newPiecesDrawState,
      redraw: (dr, ds, frame) => redrawPieces(draw, dr, ds, frame),
    };
  if ("paths" in draw)
    return {
      moveTime: LEAVE_TIME,
      colors: pathsColors,
      newDrawState: newPathsDrawState,
      redraw: (dr, ds, frame) => redrawPaths(draw, dr, ds, frame),
    };
  return {
    moveTime: CHANGE_TIME,
    colors: positionColors,
    newDrawState: newPositionDrawState,
    redraw: (dr, ds, frame) => redrawPosition(draw, dr, ds, frame),
  };
}
