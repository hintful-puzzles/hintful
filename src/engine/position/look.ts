/** How a planning game looks, by what its description draws: a pair
 * (`render.ts`) or tiles (`tiles.ts`). */

import type { Frame, GameDrawing } from "../contract/game.ts";
import type { Color, PaletteScheme, Size } from "../contract/types.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PositionState } from "./board.ts";
import type { PositionUi } from "./input.ts";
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
  type TilesDraw,
  tilesColors,
  tilesScheme,
} from "./tiles.ts";

/** What a planning game draws. */
export type PositionDraw = PairDraw | TilesDraw;

/** What differs between the ways a planning game is drawn. */
interface PositionLook {
  /** How long a move takes to show. */
  readonly moveTime: number;
  readonly paletteScheme: Partial<PaletteScheme>;
  colors(background: Color): Color[];
  newDrawState(size: Size, tileSize: number): PositionDrawState;
  redraw<P extends Layers, B, M>(
    dr: GameDrawing,
    ds: PositionDrawState,
    frame: Frame<PositionState<P, B>, PositionUi, M>,
  ): void;
}

export const lookOf = (draw: PositionDraw): PositionLook =>
  "tiles" in draw
    ? {
        moveTime: SLIDE_TIME,
        paletteScheme: tilesScheme,
        colors: tilesColors,
        newDrawState: newTilesDrawState,
        redraw: (dr, ds, frame) => redrawTiles(draw, dr, ds, frame),
      }
    : {
        moveTime: CHANGE_TIME,
        paletteScheme: {},
        colors: positionColors,
        newDrawState: newPositionDrawState,
        redraw: (dr, ds, frame) => redrawPosition(draw, dr, ds, frame),
      };
