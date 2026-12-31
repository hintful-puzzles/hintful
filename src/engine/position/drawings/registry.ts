/** The drawings of a planning game's board, registered. */

import { lossBlink } from "../../render/win-wave.ts";
import type { CardsDraw } from "../cards-draw.ts";
import type { CellsDraw } from "../cells-draw.ts";
import type { ColorsDraw } from "../colors-draw.ts";
import type { DiscsDraw } from "../discs-draw.ts";
import type { RopesDraw } from "../hooked-ropes/draw.ts";
import type { MoversDraw } from "../movers-draw.ts";
import type { NetworkDraw } from "../network-draw.ts";
import type { PathsDraw } from "../path-draw.ts";
import type { PiecesDraw } from "../pieces.ts";
import type { PointsDraw } from "../points-draw.ts";
import type { PairDraw } from "../render.ts";
import type { SticksDraw } from "../sticks-draw.ts";
import type { TilesDraw } from "../tiles.ts";
import type { TilingDraw } from "../tiling-draw.ts";
import type { TubesDraw } from "../tubes-draw.ts";
import { cardsDrawing } from "./cards.ts";
import { cellsDrawing } from "./cells.ts";
import { colorsDrawing } from "./colors.ts";
import { discsDrawing } from "./discs.ts";
import type { Drawing, DrawingKind, DrawnGame } from "./drawing.ts";
import { moversDrawing } from "./movers.ts";
import { networkDrawing } from "./network.ts";
import { pairDrawing } from "./pair.ts";
import { pathsDrawing } from "./paths.ts";
import { piecesDrawing } from "./pieces.ts";
import { pointsDrawing } from "./points.ts";
import { ropesDrawing } from "./ropes.ts";
import { sticksDrawing } from "./sticks.ts";
import { tilesDrawing } from "./tiles.ts";
import { tilingDrawing } from "./tiling.ts";
import { tubesDrawing } from "./tubes.ts";

/** What each drawing is told, under the key that names it. */
interface DrawingKinds {
  readonly pair: PairDraw;
  readonly tiles: TilesDraw;
  readonly network: NetworkDraw;
  readonly pieces: PiecesDraw;
  readonly paths: PathsDraw;
  readonly colors: ColorsDraw;
  readonly discs: DiscsDraw;
  readonly tubes: TubesDraw;
  readonly cells: CellsDraw;
  readonly movers: MoversDraw;
  readonly cards: CardsDraw;
  readonly tiling: TilingDraw;
  readonly points: PointsDraw;
  readonly sticks: SticksDraw;
  readonly ropes: RopesDraw;
}

/** What a planning game draws. */
export type PositionDraw = DrawingKinds[keyof DrawingKinds];

const DRAWINGS: { readonly [K in keyof DrawingKinds]: DrawingKind<DrawingKinds[K]> } = {
  pair: pairDrawing,
  tiles: tilesDrawing,
  network: networkDrawing,
  pieces: piecesDrawing,
  paths: pathsDrawing,
  colors: colorsDrawing,
  discs: discsDrawing,
  tubes: tubesDrawing,
  cells: cellsDrawing,
  movers: moversDrawing,
  cards: cardsDrawing,
  tiling: tilingDrawing,
  points: pointsDrawing,
  sticks: sticksDrawing,
  ropes: ropesDrawing,
};

/** The keys the drawings are named by. */
export const DRAWING_KEYS = Object.keys(DRAWINGS) as readonly (keyof DrawingKinds)[];

/** The key `draw` names its drawing by. A compiled drawing has exactly one, so
 * the registry's order decides nothing. */
export function drawingKey(draw: object): keyof DrawingKinds {
  const keys = DRAWING_KEYS.filter((k) => k in draw);
  if (keys.length !== 1)
    throw new Error(`position: a drawing is named by one key, and this by [${keys}]`);
  return keys[0];
}

/** The drawing `draw` names, made for one game. The board's one flash of its own
 * is the blink of the move that loses it. */
export function drawingBy(draw: PositionDraw, game: DrawnGame): Drawing {
  // The key pairs the record with what it is told, which the union of them
  // does not narrow.
  const make = DRAWINGS[drawingKey(draw)] as DrawingKind<never>;
  const drawing = make(draw as never, game);
  return {
    ...drawing,
    redraw: (dr, ds, frame) =>
      drawing.redraw(dr, ds, { ...frame, flash: lossBlink(frame.flash) }),
  };
}
