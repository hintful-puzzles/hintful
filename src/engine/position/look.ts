/** How a planning game looks, by what its description draws: a pair
 * (`render.ts`), tiles (`tiles.ts`, or `block-draw.ts` where blocks of them
 * turn), a network (`network-draw.ts`), pieces
 * (`pieces.ts`), paths (`path-draw.ts`), colors (`colors-draw.ts`), discs
 * (`discs-draw.ts`), tubes (`tubes-draw.ts`), cells (`cells-draw.ts`),
 * movers (`movers-draw.ts`), cards (`cards-draw.ts`), a tiling (`tiling-draw.ts`), points
 * (`points-draw.ts`), a pile of sticks (`sticks-draw.ts`) or hooked ropes
 * (`hooked-ropes/draw.ts`). */

import type { Frame, GameDrawing } from "../contract/game.ts";
import type { Color, PaletteScheme, Size } from "../contract/types.ts";
import { lossBlink } from "../render/win-wave.ts";
import type { Layers } from "../solve/position-runtime.ts";
import {
  blockColors,
  blockScheme,
  redrawBlocks,
  sideOf,
  type TurningBlocks,
  turnTime,
} from "./block-draw.ts";
import type { PositionBoard, PositionState } from "./board.ts";
import {
  type CardsDraw,
  cardsColors,
  cardsMoveTime,
  newCardsDrawState,
  type Picking,
  redrawCards,
} from "./cards-draw.ts";
import {
  type CellsDraw,
  cellsColors,
  cellsMoveTime,
  newCellsDrawState,
  type RulesOn,
  redrawCells,
  traveling,
} from "./cells-draw.ts";
import {
  type ColorsDraw,
  colorsColors,
  redrawColors,
  type WaveSource,
} from "./colors-draw.ts";
import {
  type DiscsDraw,
  discsColors,
  newDiscsDrawState,
  numberedDiscsColors,
  redrawDiscs,
} from "./discs-draw.ts";
import {
  newRopesDrawState,
  ROPE_TIME,
  type RopesDraw,
  redrawRopes,
  ropesColors,
} from "./hooked-ropes/draw.ts";
import { SETTLE_TIME } from "./hooked-ropes/picture.ts";
import type { PositionUi } from "./input.ts";
import { joinedColors, newJoinedDrawState, redrawJoined } from "./joined-draw.ts";
import { SLIDE_TIME, type SlidingLines } from "./line-draw.ts";
import {
  type MoversDraw,
  moversColors,
  moversMoveTime,
  newMoversDrawState,
  redrawMovers,
} from "./movers-draw.ts";
import type { PoweredNetwork } from "./network.ts";
import { type NetworkDraw, networkColors, redrawNetwork } from "./network-draw.ts";
import { pathsColors } from "./path-art.ts";
import {
  leaveTime,
  newPathsDrawState,
  type PathsDraw,
  redrawPaths,
} from "./path-draw.ts";
import {
  type AxisOf,
  newPiecesDrawState,
  type PiecesDraw,
  piecesColors,
  piecesScheme,
  redrawPieces,
} from "./pieces.ts";
import {
  newPointsDrawState,
  POINTS_MOVE_TIME,
  POINTS_SOLVE_TIME,
  type PointsDraw,
  type PointsStepOf,
  pointsColors,
  pointsScheme,
  redrawPoints,
} from "./points-draw.ts";
import {
  CHANGE_TIME,
  newPositionDrawState,
  type PairDraw,
  type PositionDrawState,
  positionColors,
  redrawPosition,
} from "./render.ts";
import type { SolidTiled } from "./rolls.ts";
import {
  newSticksDrawState,
  redrawSticks,
  type SticksDraw,
  sticksColors,
  sticksMoveTime,
  sticksScheme,
} from "./sticks-draw.ts";
import {
  newTilesDrawState,
  redrawTiles,
  type TilesDraw,
  tilesColors,
  tilesScheme,
} from "./tiles.ts";
import {
  redrawTiling,
  type TilingDraw,
  tilingColors,
  tilingMoveTime,
} from "./tiling-draw.ts";
import {
  newTubesDrawState,
  type OwnColors,
  redrawTubes,
  type TubesDraw,
  tubesColors,
  tubesMoveTime,
} from "./tubes-draw.ts";
import type { Wait } from "./waits.ts";

/** What a planning game draws. */
export type PositionDraw =
  | PairDraw
  | TilesDraw
  | NetworkDraw
  | PiecesDraw
  | PathsDraw
  | ColorsDraw
  | DiscsDraw
  | TubesDraw
  | CellsDraw
  | MoversDraw
  | CardsDraw
  | TilingDraw
  | PointsDraw
  | SticksDraw
  | RopesDraw;

/** What differs between the ways a planning game is drawn. */
interface PositionLook {
  /** How long a move takes to show on `board`, from `was` to `now` through
   * the positions `via` a line passed: `dir` negative where `now` is the
   * earlier, an undo's. */
  moveTime(
    board: PositionBoard<unknown>,
    was: Layers,
    now: Layers,
    dir: number,
    via: readonly Layers[],
  ): number;
  /** How long a dragged piece let go of takes to go back to its place. */
  readonly returnTime?: number;
  readonly paletteScheme?: Partial<PaletteScheme>;
  colors(background: Color): Color[];
  newDrawState(size: Size, tileSize: number): PositionDrawState;
  redraw<P extends Layers, B, M>(
    dr: GameDrawing,
    ds: PositionDrawState,
    frame: Frame<PositionState<P, B>, PositionUi, M, unknown, Wait>,
  ): void;
}

/** What a look reads of its game besides what it draws, each `null` where
 * the game has none. */
interface LookParts {
  readonly sliding: SlidingLines | null;
  readonly network: PoweredNetwork<never, never> | null;
  readonly blocks: TurningBlocks | null;
  readonly waveSource: WaveSource | null;
  readonly lost: (state: PositionState<Layers, unknown>) => boolean;
  readonly rulesOn: RulesOn | null;
  readonly picking: Picking | null;
  readonly tiledOf: ((s: PositionState<Layers, unknown>) => SolidTiled) | null;
  readonly puts: PointsStepOf | null;
  readonly axisOf: AxisOf | null;
  readonly ownColors: OwnColors | null;
}

/** How `draw` looks, on a board whose lines `sliding` says slide, where they
 * do, or whose blocks `blocks` turn, as tiles or as the wires of `network`;
 * as colors, whose win flash spreads from `waveSource`'s cell where there is
 * one. The board's one flash of its own is the blink of the move that loses
 * it. A token of cells finds its route by `rulesOn`'s rules, a board of
 * cards draws the buttons of `picking` and dims by them, and a tiled board
 * lies as `tiledOf` says. A piece `axisOf` keeps to one axis shows it, and a
 * string is tied to its color of `ownColors`. */
export function lookOf(
  draw: PositionDraw,
  parts: Partial<LookParts> = {},
): PositionLook {
  const look = drawnLook(draw, {
    sliding: null,
    network: null,
    blocks: null,
    waveSource: null,
    lost: () => false,
    rulesOn: null,
    picking: null,
    tiledOf: null,
    puts: null,
    axisOf: null,
    ownColors: null,
    ...parts,
  });
  return {
    ...look,
    redraw: (dr, ds, frame) =>
      look.redraw(dr, ds, { ...frame, flash: lossBlink(frame.flash) }),
  };
}

function tilingLook(
  draw: TilingDraw,
  tiledOf: ((s: PositionState<Layers, unknown>) => SolidTiled) | null,
): PositionLook {
  // The compiler holds a drawn tiling to a tiled board.
  if (tiledOf === null) throw new Error("position: a tiling drawn, and no tiles");
  return {
    // The solid rolls across each side it crosses.
    moveTime: (_, was, now, _dir, via) => tilingMoveTime(draw, was, now, via),
    colors: tilingColors,
    newDrawState: newPositionDrawState,
    redraw: (dr, ds, frame) => redrawTiling(draw, tiledOf, dr, ds, frame),
  };
}

function pointsLook(draw: PointsDraw, puts: PointsStepOf | null): PositionLook {
  // The compiler holds a board of points to the gesture that puts them,
  // whose move a step's marks are read off.
  if (puts === null) throw new Error("position: points drawn, and none put");
  return {
    // A point glides; Solve's line of moves is slower.
    moveTime: (_, _was, _now, _dir, via) =>
      via.length > 0 ? POINTS_SOLVE_TIME : POINTS_MOVE_TIME,
    paletteScheme: pointsScheme,
    colors: pointsColors,
    newDrawState: newPointsDrawState,
    redraw: (dr, ds, frame) => redrawPoints(draw, puts, dr, ds, frame),
  };
}

/** A board that lies on no rows: a tiling, points or sticks. */
type UnlinedDraw = TilingDraw | PointsDraw | SticksDraw;

const isUnlined = (draw: PositionDraw): draw is UnlinedDraw =>
  "tiling" in draw || "points" in draw || "sticks" in draw;

function unlinedLook(
  draw: UnlinedDraw,
  tiledOf: LookParts["tiledOf"],
  puts: PointsStepOf | null,
): PositionLook {
  if ("tiling" in draw) return tilingLook(draw, tiledOf);
  if ("points" in draw) return pointsLook(draw, puts);
  return sticksLook(draw);
}

const sticksLook = (draw: SticksDraw): PositionLook => ({
  // The sticks of a line leave one after another.
  moveTime: (_board, _was, _now, _dir, via) => sticksMoveTime(via),
  paletteScheme: sticksScheme,
  colors: sticksColors,
  newDrawState: newSticksDrawState,
  redraw: (dr, ds, frame) => redrawSticks(draw, dr, ds, frame),
});

function networkLook(
  draw: Extract<PositionDraw, { readonly network: unknown }>,
  sliding: SlidingLines | null,
  network: PoweredNetwork<never, never> | null,
): PositionLook {
  // The compiler holds a drawn network to both.
  if (sliding === null || network === null)
    throw new Error("position: a network drawn, and none that slides");
  return {
    moveTime: () => SLIDE_TIME,
    colors: networkColors,
    newDrawState: newTilesDrawState,
    redraw: (dr, ds, frame) => redrawNetwork(draw, network, sliding, dr, ds, frame),
  };
}

const ropesLook = (draw: RopesDraw): PositionLook => ({
  moveTime: () => ROPE_TIME,
  returnTime: SETTLE_TIME,
  colors: ropesColors,
  newDrawState: newRopesDrawState,
  redraw: (dr, ds, frame) => redrawRopes(draw, dr, ds, frame),
});

const tubesLook = (draw: TubesDraw, ownColors: OwnColors | null): PositionLook => ({
  // A pour flies from its tube to the other.
  moveTime: (board, was, now) => tubesMoveTime(draw, ownColors, board, was, now),
  colors: tubesColors,
  newDrawState: newTubesDrawState,
  redraw: (dr, ds, frame) => redrawTubes(draw, ownColors, dr, ds, frame),
});

const moversLook = (draw: MoversDraw): PositionLook => ({
  // The mover crosses each square on its way.
  moveTime: (board, was, now) => moversMoveTime(draw, board, was, now),
  colors: moversColors,
  newDrawState: newMoversDrawState,
  redraw: (dr, ds, frame) => redrawMovers(draw, dr, ds, frame),
});

const piecesOnLook = (draw: MoversDraw | RopesDraw): PositionLook =>
  "movers" in draw ? moversLook(draw) : ropesLook(draw);

function cellsLook(
  draw: CellsDraw,
  rulesOn: RulesOn | null,
  lost: (state: PositionState<Layers, unknown>) => boolean,
): PositionLook {
  const travelOf = traveling(draw, rulesOn);
  return {
    // The token travels from its square to its new one.
    moveTime: (board, was, now, dir) => cellsMoveTime(travelOf, board, was, now, dir),
    colors: cellsColors,
    newDrawState: newCellsDrawState,
    redraw: (dr, ds, frame) => redrawCells(draw, travelOf, lost, dr, ds, frame),
  };
}

function drawnLook(
  draw: PositionDraw,
  {
    sliding,
    network,
    blocks,
    waveSource,
    lost,
    rulesOn,
    picking,
    tiledOf,
    puts,
    axisOf,
    ownColors,
  }: LookParts,
): PositionLook {
  if (isUnlined(draw)) return unlinedLook(draw, tiledOf, puts);
  if ("network" in draw) return networkLook(draw, sliding, network);
  if ("tiles" in draw && blocks !== null)
    return {
      moveTime: (board) => turnTime(sideOf(blocks, board)),
      paletteScheme: blockScheme,
      colors: blockColors,
      newDrawState: newTilesDrawState,
      redraw: (dr, ds, frame) => redrawBlocks(draw, blocks, dr, ds, frame),
    };
  if ("tiles" in draw)
    return {
      moveTime: () => SLIDE_TIME,
      paletteScheme: tilesScheme,
      colors: tilesColors,
      newDrawState: newTilesDrawState,
      redraw: (dr, ds, frame) => redrawTiles(draw, dr, ds, frame, sliding),
    };
  if ("pieces" in draw)
    return {
      // The hold has shown the piece on its way.
      moveTime: () => 0,
      paletteScheme: piecesScheme,
      colors: piecesColors,
      newDrawState: newPiecesDrawState,
      redraw: (dr, ds, frame) => redrawPieces(draw, axisOf, dr, ds, frame),
    };
  if ("paths" in draw)
    return {
      moveTime: (_board, _was, _now, _dir, via) => leaveTime(via),
      colors: pathsColors,
      newDrawState: newPathsDrawState,
      redraw: (dr, ds, frame) => redrawPaths(draw, dr, ds, frame),
    };
  if ("discs" in draw)
    return {
      // A piece is on its way by the hand that drags it, or not at all.
      moveTime: () => 0,
      colors: draw.discs.numbered === true ? numberedDiscsColors : discsColors,
      newDrawState: newDiscsDrawState,
      redraw: (dr, ds, frame) => redrawDiscs(draw, dr, ds, frame),
    };
  if ("cells" in draw) return cellsLook(draw, rulesOn, lost);
  if ("movers" in draw || "ropes" in draw) return piecesOnLook(draw);
  if ("tubes" in draw) return tubesLook(draw, ownColors);
  if ("cards" in draw)
    return {
      // A merge's card slides onto the other.
      moveTime: (_, was, now) => cardsMoveTime(draw, was, now),
      colors: cardsColors,
      newDrawState: newCardsDrawState(draw, picking?.gesture ?? null),
      redraw: (dr, ds, frame) => redrawCards(draw, picking, dr, ds, frame),
    };
  if ("colors" in draw && draw.colors.bounds === "joined")
    return {
      moveTime: () => 0,
      colors: joinedColors,
      newDrawState: newJoinedDrawState,
      redraw: (dr, ds, frame) =>
        redrawJoined(draw.colors, waveSource, lost, dr, ds, frame),
    };
  if ("colors" in draw)
    return {
      // A square takes its new color at once, as a fill does on paper.
      moveTime: () => 0,
      colors: colorsColors,
      newDrawState: newPositionDrawState,
      redraw: (dr, ds, frame) => redrawColors(draw, waveSource, dr, ds, frame),
    };
  return {
    moveTime: () => CHANGE_TIME,
    colors: positionColors,
    newDrawState: newPositionDrawState,
    redraw: (dr, ds, frame) => redrawPosition(draw, dr, ds, frame),
  };
}
