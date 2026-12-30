/**
 * A planning game built from its compiled description: `fillGame`'s
 * counterpart, on the position board (`board.ts`). The compiler writes the
 * module that calls this and registers the game (`describe/sources.ts`,
 * `gameModule`), which typechecks only where the description states all a game
 * needs.
 */

import { drawRejected } from "../contract/deal-census.ts";
import { descValue } from "../contract/desc-error.ts";
import type { DifficultyContract } from "../contract/difficulty.ts";
import {
  type Game,
  type GameInput,
  type GamePref,
  type HintMarkLegend,
  type MistakeCheck,
  type Mistakes,
  type NoSolutionProof,
  type SolveResult,
  UI_UPDATE,
} from "../contract/game.ts";
import type { MarkedDeadEnd } from "../contract/hint-refusal.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { GATED, LISTED } from "../contract/sections.ts";
import { NO_SOLUTION, SOLUTION_UNKNOWN } from "../contract/solve-failure.ts";
import type { GameStatus, MoveTarget, Point, Size } from "../contract/types.ts";
import { transposeDimensions } from "../game-id/params.ts";
import { variationsOf } from "../game-id/settings/flag.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import { byIndex, type Drawn, drawnAs, positionCallouts } from "../hint/callouts.ts";
import { lossCodec } from "../input/loss-count.ts";
import { playedByTargetVerbs } from "../input/target-verb.ts";
import { closestOrientation, solvedLayout, writeLayout } from "../points/layout.ts";
import { extentOf, linesOf, POINT, POINTS_TILE, pointsOf } from "../points/points.ts";
import type { RandomState } from "../random/index.ts";
import { LOSS_BLINK_S } from "../render/win-wave.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import type { Layers, PositionRules, RelationDeal } from "../solve/position-runtime.ts";
import { aimInput, keysBeside } from "./aim-input.ts";
import { type Backward, backwardStart } from "./backward-deal.ts";
import { blockKind, type TurningBlocks } from "./block-draw.ts";
import { blockInput } from "./block-input.ts";
import {
  type PlayedMove,
  type PositionBoard,
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { aimedCards, type Cards, cardsPosition, dealtCards } from "./cards-deal.ts";
import { type CardsDraw, shapeOf as cardsShape } from "./cards-draw.ts";
import { cardsGrid, cardsLayout, PREFERRED_CARDS_TILE } from "./cards-layout.ts";
import { liftInput } from "./carry-input.ts";
import { type Carve, carvedStart } from "./carve.ts";
import { PREFERRED_CELLS_TILE } from "./cells-draw.ts";
import { MOST_COLORS } from "./colors-draw.ts";
import {
  type Arrange,
  arranged,
  dealRelations,
  type RandomStart,
  randomStart,
  type Scramble,
  type Shuffle,
  scrambled,
  shuffled,
  shuffledTree,
  shufflesOf,
} from "./deal.ts";
import {
  decodePosition,
  encodePosition,
  type PositionSegment,
  turnedOf,
} from "./desc.ts";
import { grownFinish, statedFinish } from "./finished.ts";
import { dealtGraph, type Graph } from "./graph-deal.ts";
import { type PlannedModule, positionHint } from "./hint.ts";
import { holdInput } from "./hold.ts";
import { HOLES_A_ROPE } from "./hooked-ropes/deal.ts";
import { MOST_ROPES } from "./hooked-ropes/draw.ts";
import { ropeAt } from "./hooked-ropes/press.ts";
import { type Ropes, ropesStart } from "./hooked-ropes/start.ts";
import {
  type PositionGesture,
  type PositionUi,
  selectingAt,
  type TapGesture,
  tapInput,
} from "./input.ts";
import { joinedSize } from "./joined-draw.ts";
import { onlyAxis } from "./journey.ts";
import { lookOf, type PositionDraw } from "./look.ts";
import { wallsOf } from "./movers.ts";
import { dealtMovers } from "./movers-deal.ts";
import type { Across, PoweredNetwork } from "./network.ts";
import { wiredKind } from "./network-draw.ts";
import {
  type DealRoom,
  isList,
  type PositionParams,
  type PositionPreset,
  positionParams,
} from "./params.ts";
import { type Lay, laidStart } from "./path-deal.ts";
import { leavingLine, pathsLeft } from "./paths.ts";
import { pickInput } from "./pick-input.ts";
import type { AxisOf } from "./pieces.ts";
import { type Pile, piledStart } from "./pile-deal.ts";
import { folder } from "./planners/folds.ts";
import { mender } from "./planners/mends.ts";
import { merger } from "./planners/merges.ts";
import { reacher } from "./planners/reaches.ts";
import { positionPlayed } from "./played.ts";
import type { PointsDraw } from "./points-draw.ts";
import { pointsInput } from "./points-input.ts";
import {
  borderOf,
  type PositionDrawState,
  PREFERRED_TILE_SIZE,
  positionSize,
} from "./render.ts";
import {
  boardTiling,
  type Rolls,
  rolledTables,
  type SolidTiled,
  tileClasses,
} from "./rolls.ts";
import { ropedStart } from "./rope-deal.ts";
import { runInput } from "./run-input.ts";
import { type Scatter, scatteredStart } from "./scatter.ts";
import { type Shapes, shapesStart } from "./shapes-deal.ts";
import { sideAimInput } from "./side-aim-input.ts";
import { allowedSlides, slideInput } from "./slide-input.ts";
import { type Split, splitStart, splitTier } from "./split-deal.ts";
import { type Sprinkle, sprinkled, sprinkleRoom } from "./sprinkle.ts";
import { sticksSize } from "./sticks-draw.ts";
import { sticksGeometry } from "./sticks-input.ts";
import { positionText } from "./text.ts";
import { pieceKind, type TilesDraw } from "./tiles.ts";
import { tilingLayout } from "./tiling.ts";
import { type Tubes, tubesStart } from "./tubes-deal.ts";
import type { OwnColors } from "./tubes-draw.ts";
import { PREFERRED_TUBES_TILE, tubeBoard, tubesSize } from "./tubes-layout.ts";
import { type Unplay, unplayed } from "./unplay.ts";
import { waitInput } from "./wait-input.ts";
import { falseWaits, pathPieces, placePieces, type Wait } from "./waits.ts";

/** What a planning game's compiled module holds of how it is played. */
export interface PlayedPosition<P extends Layers, M, B, D extends string>
  extends PositionModule<P, M, B, D> {
  readonly play: PositionParams & {
    readonly boards: readonly PositionPreset[];
    readonly gesture: PositionGesture;
    readonly draw: PositionDraw;
    /** Why no move can be a mistake, in a game whose player marks nothing. */
    readonly noMistakes?: string;
    /** Why the board turned on its side would be another puzzle, in a game
     * whose moves read a direction. */
    readonly noTranspose?: string;
    /** In a game whose player marks that one piece waits on another, that is
     * blocked by it as `blockers` says, which Check compares the marks with:
     * what the controls call a piece, and on a board of places, the layer that
     * is not 0 on a place while its piece is there. */
    readonly waits?: { readonly noun: string; readonly present?: string };
    /** What the status bar calls the boards the player lost, in a game that
     * has a lost position. */
    readonly losses?: string;
    /** What the moves counted are called, one and several, in a game that
     * counts only some of its moves. */
    readonly counted?: readonly [one: string, many: string];
    /** The count of the board the moves score, which the status bar says
     * after the moves, in a game that scores them. */
    readonly score?: string;
    /** What the status bar calls the paths it counts in place of the moves,
     * in a game that counts them. */
    readonly left?: string;
    /** The number setting that says how many moves shuffle the start, in a
     * game whose deal shuffles it. */
    readonly shuffles?: string;
    /** The layer of the pieces that Solve places as the finished board has
     * them, in a game whose planner may find no line of moves. */
    readonly places?: string;
    /** Layers older saves hold and the position no longer has. */
    readonly unusedLayers?: readonly string[];
    /** Whether the cursor wraps round the board's edges. */
    readonly wrap?: true;
    readonly id: readonly PositionSegment[];
    /** The tables a solid's rolls over its tiling fill, in a game that rolls
     * one. */
    readonly rolls?: Rolls;
  };
  /** How the deal makes the starting position, where the game deals: the
   * params read the room it needs. */
  readonly start?: DealtStart<P, M, B>;
  /** The cells a press on `s` selects, where the gesture's press selects
   * first. */
  selection?(
    p: P,
    sp: GridSpace,
    dealt: B,
    variations: readonly string[],
    s: number,
  ): readonly number[];
  /** The board's wires, where its description has a network. */
  readonly network?: PoweredNetwork<P, B>;
  /** The cell a board of colors' win flash spreads from, where its `draw`
   * names one. */
  waveSource?(sp: GridSpace): number;
  /** The definitions the game reads beside its rules, where it reads any. */
  views?(
    sp: GridSpace,
    dealt: B,
    variations: readonly string[],
  ): Readonly<Record<string, (p: P, ...a: number[]) => readonly number[]>>;
  /** The least and most value of each layer the ID writes as free values,
   * where it writes any. */
  valueBounds?(
    sp: GridSpace,
    sizes: B,
  ): Readonly<Record<string, readonly [number, number]>>;
  /** The cells of the pieces that block the piece keyed at `key`, where the
   * player marks that one piece waits on another. */
  blockers?(p: P, sp: GridSpace, dealt: B, key: number): readonly number[];
}

/** What a planning game born from its description's compiled module holds. */
export type BornPosition<
  P extends Layers,
  M,
  B,
  D extends string,
  R extends string,
> = PlayedPosition<P, M, B, D> &
  PlannedModule<P, M, B, R> & {
    readonly play: {
      /** What each mark of the hint means. */
      readonly hintMarks: HintMarkLegend["roles"];
    };
    /** How the deal makes each relation the board deals. */
    relations(sp: GridSpace): Readonly<Record<string, RelationDeal>>;
    /** How the deal makes the starting position. */
    readonly start: DealtStart<P, M, B>;
  };

/** How a deal makes the starting position. */
type DealtStart<P extends Layers, M, B> =
  | Scramble
  | Shuffle<P, M, B>
  | Arrange<P, B>
  | Carve
  | Lay<P, B>
  | RandomStart
  | Backward
  | Tubes
  | Split
  | Movers
  | Ropes
  | Shapes
  | Sprinkle<P, B>
  | Unplay
  | Cards
  | Graph
  | Pile
  | RulesetStarts;

/** A start of movers, dealt as `movers-deal.ts` says: their layers; the number
 * setting that says how many slides the goal takes; how many squares there are
 * to a corner of wall; and the most slides a mover makes to one purpose. */
interface Movers {
  readonly movers: string;
  readonly walls: string;
  readonly goal: string;
  readonly slides: string;
  readonly corner: number;
  readonly walk: number;
}

/** How the deal makes the start under each value of the size `by`, the
 * ruleset's, from `from` up. */
interface RulesetStarts {
  readonly by: string;
  readonly from: number;
  readonly starts: readonly (Carve | Scatter)[];
}

/** The room `module`'s deal needs, which its params refuse a board short of,
 * where the deal says so. */
function roomOf<P extends Layers, M, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
): DealRoom | null {
  const { start, play, units } = module;
  if (start === undefined) return null;
  if ("tangle" in start) {
    const { ropes } = start;
    return {
      doc: `Each rope needs ${HOLES_A_ROPE} holes of the grid.`,
      refusal: (p) => {
        const sp = describedSpace(units, p.w, p.h);
        const most = module.valueBounds?.(sp, { ...p.sizes } as B)[ropes]?.[1] ?? 0;
        return p.w * p.h < (HOLES_A_ROPE * most) / 2 ? `${most / 2} ropes` : null;
      },
    };
  }
  if (!("sprinkle" in start) || start.room === null) return null;
  return {
    doc: start.room.doc,
    refusal: (p) =>
      sprinkleRoom(
        start,
        describedSpace(units, p.w, p.h),
        { ...p.sizes } as B,
        tileClasses(play, p),
      ),
  };
}

/** A board of `n` points: a square. */
const pointsSize = ({ points }: PointsDraw, n: number, tileSize: number): Size => {
  const side = extentOf(n, points.density) * tileSize;
  return { w: side, h: side };
};

/** A callout's cell on a board of tiles: the tile that stands there. */
const onTiles = (draw: TilesDraw) =>
  drawnAs(
    pieceKind(draw),
    (c, s: PositionState<Layers, unknown>) => s.position[draw.tiles.layer][c],
  );

/** What a callout's cell is drawn as on a board drawn as `draw`, its tiles
 * turning `blocks` where they are: the piece that stands there. */
const calloutCellsOf = (
  draw: PositionDraw,
  blocks: boolean,
): Drawn<PositionState<Layers, unknown>> =>
  "tiles" in draw
    ? { cell: blocks ? byIndex(blockKind(draw)) : onTiles(draw) }
    : "network" in draw
      ? { cell: byIndex(wiredKind(draw)) }
      : "points" in draw
        ? { cell: byIndex(POINT) }
        : {};

/** The tile size a board drawn as `draw` prefers. */
const preferredTileOf = (draw: PositionDraw): number =>
  "points" in draw
    ? POINTS_TILE
    : "tubes" in draw
      ? PREFERRED_TUBES_TILE
      : "cards" in draw
        ? PREFERRED_CARDS_TILE
        : "cells" in draw
          ? PREFERRED_CELLS_TILE
          : PREFERRED_TILE_SIZE;

/** The board `module` is played on, its held pieces' journeys included. */
const playOf = <
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  id: string,
  module: PlayedPosition<P, M, B, D>,
) => {
  const { play } = module;
  const { gesture } = play;
  const carrying = "carries" in gesture ? gesture : null;
  return {
    ...positionPlay(id, module, {
      carrying,
      sliding: "slides" in gesture ? gesture : null,
      blocks: "block" in gesture ? gesture : null,
      paths: pathsOf(play),
      marks: piecesOf(play),
      places: play.places,
    }),
    tiledOf: isList(play.size) && play.size.tiles !== undefined ? tiledOn(play) : null,
  };
};

/** The tiles a board of `play`'s lies on, read off the sizes it was dealt,
 * which a choice of solid and the tiling's sides are among. */
const tiledOn =
  (play: Pick<PositionParams, "size" | "settings">) =>
  (s: PositionState<Layers, unknown>): SolidTiled => {
    const { w, h, dealt } = s.board;
    const sizes = dealt as Readonly<Record<string, number>>;
    return tilingOf(play, { w, h, diff: 0, sizes });
  };

/** The tiles of board `p`, which is a tiled one. */
function tilingOf(
  play: Pick<PositionParams, "size" | "settings">,
  p: BoardParams,
): SolidTiled {
  const tiled = boardTiling(play, p);
  if (tiled === null) throw new Error("position: a tiled board, and no tiling");
  return tiled;
}

/** The layers of the board's paths, where it has any: the compiler refuses a
 * second segment of them. */
const pathsOf = ({ id }: { readonly id: readonly PositionSegment[] }) =>
  id.flatMap((s) => ("paths" in s ? [s] : []))[0] ?? null;

/** The pieces the player marks between, where they mark any: the board's
 * paths, or its places. */
function piecesOf(play: PlayedPosition<Layers, unknown, unknown, string>["play"]) {
  const { waits } = play;
  if (waits === undefined) return null;
  const paths = pathsOf(play);
  if (paths !== null) return pathPieces(paths);
  // The compiler names the layer where the board has no paths.
  if (waits.present === undefined)
    throw new Error("position: marks between places, and no layer of them");
  return placePieces(waits.present);
}

/** A move of a planning game's module, which names what it does. */
type Named = { readonly move: string };

/** What the parts of a planning game read of its module and its board. */
interface PartsCx<P extends Layers, M extends Named, B, D extends string> {
  readonly module: PlayedPosition<P, M, B, D>;
  readonly play: PlayedPosition<P, M, B, D>["play"];
  readonly on: ReturnType<typeof playOf<P, M, B, D>>;
  /** The cells a press selects, where the gesture's press selects first. */
  readonly selection?: (s: PositionState<P, B>, at: number) => readonly number[];
  readonly cards: Extract<PositionDraw, CardsDraw> | null;
  readonly picking: Extract<PositionGesture, { readonly picks: unknown }> | null;
  readonly paths: ReturnType<typeof pathsOf>;
  readonly pieces: ReturnType<typeof piecesOf>;
}

/** A planning game's handling of input, as its gesture makes it. */
type PartsInput<P extends Layers, M, B> = Pick<
  Game<
    BoardParams,
    PositionState<P, B>,
    PositionMove<M>,
    PositionUi,
    PositionDrawState
  >,
  "interpretMove" | "changedState" | "targetVerbs" | "hover" | "uiCodec"
> & {
  newUi(s: PositionState<P, B>): PositionUi;
  prefs?: GamePref<PositionUi>[];
  /** Folded into the game's `input`. */
  keysActAt?: GameInput<
    BoardParams,
    PositionState<P, B>,
    PositionUi,
    PositionDrawState
  >["keysActAt"];
};

/** What the parts of `module`'s game read, on `on`. */
function partsCx<P extends Layers, M extends Named, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  on: PartsCx<P, M, B, D>["on"],
): PartsCx<P, M, B, D> {
  const { play, selection: selectionOf } = module;
  const { gesture } = play;
  return {
    module,
    play,
    on,
    selection:
      selectionOf === undefined
        ? undefined
        : (s, at) =>
            selectionOf(
              s.position,
              on.spaceOf(s),
              s.board.dealt,
              s.board.variations,
              at,
            ),
    cards: "cards" in play.draw ? play.draw : null,
    picking: "picks" in gesture ? gesture : null,
    paths: pathsOf(play),
    pieces: piecesOf(play),
  };
}

/** How `cx`'s game reads input, and what the app is told of it. */
function inputHooks<P extends Layers, M extends Named, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
) {
  const { play, on } = cx;
  const { gesture } = play;
  const read: PartsInput<P, M, B> =
    play.losses === undefined
      ? positionInput(cx)
      : countingLosses(on, positionInput(cx));
  const { keysActAt, ...hooks } = read;
  return {
    ...hooks,
    input: {
      ...(keysActAt === undefined ? {} : { keysActAt }),
      // But for marks, arrows, blocks and a selection, a press has one
      // meaning, so a finger held still must not become the other button's.
      ...(play.waits === undefined &&
      !("slides" in gesture) &&
      !("block" in gesture) &&
      cx.selection === undefined
        ? { ignoresSecondaryButton: true }
        : {}),
    },
  };
}

/** The boards `play` offers, each under its name where it has one. */
function menuOf(
  play: {
    readonly boards: readonly PositionPreset[];
    readonly size: PositionParams["size"];
  },
  paramsOf: (b: PositionPreset) => BoardParams,
  encode: (p: BoardParams, full: boolean) => string,
) {
  const titles = new Map(
    play.boards.flatMap((b) =>
      b.named === undefined
        ? []
        : [
            [
              encode(paramsOf(b), true),
              // A list has no sides to name.
              isList(play.size) ? b.named : `${b.w}x${b.h} ${b.named}`,
            ],
          ],
    ),
  );
  // The menu asks of a board at its easiest.
  const spans = new Map(
    play.boards.map((b) => [encode(paramsOf(b), true), b.tiers ?? null]),
  );
  return {
    boards: play.boards.map(paramsOf),
    ...(play.boards.every((b) => b.tiers === undefined)
      ? {}
      : {
          tiers: (p: BoardParams) => spans.get(encode({ ...p, diff: 0 }, true)) ?? null,
        }),
    ...(titles.size === 0
      ? {}
      : { title: (p: BoardParams) => titles.get(encode(p, true)) ?? null }),
  };
}

/** The parts of a planning game that need no deal and no planner. A board of
 * paths has its Solve here, since its moves alone give the line, and so has
 * one whose Solve places it as `finished` has it. */
export function positionParts<P extends Layers, M extends Named, B, D extends string>(
  id: string,
  module: PlayedPosition<P, M, B, D>,
  on = playOf(id, module),
  finished = statedFinish(module, on.spaceOf),
) {
  const { play } = module;
  const { rulesOf, executeMove, status } = on;
  type State = PositionState<P, B>;
  const { paramsOf, ...params } = positionParams(play, roomOf(module));
  const { gesture } = play;
  const cx = partsCx(module, on);
  const inset = borderOf(gesture);
  const turnedOn = turnedOnOf(play);
  const blocks =
    "block" in gesture
      ? {
          gesture,
          rulesOf: rulesOf as unknown as TurningBlocks["rulesOf"],
          turnedOf: turnedOn,
        }
      : null;
  const { moveTime, returnTime = null, newDrawState, ...painted } = lookFor(cx, blocks);
  const unturned = unturnedOf(play);
  return {
    id,
    ...params,
    menu: menuOf(play, paramsOf, params.encodeParams),
    ...(unturned !== null || isList(play.size)
      ? {}
      : { transposeParams: transposeDimensions<BoardParams>() }),
    ...boardOf(module),
    ...inputHooks(cx),
    executeMove,
    status,
    ...leavingOf(cx),
    ...placingOf(cx, finished),
    ...drawnOf(cx),
    ...checkedOf(cx),
    callouts: positionCallouts(
      rulesOf,
      (s: State) => s.position,
      calloutCellsOf(play.draw, blocks !== null),
    ),
    notApplicable: {
      ...(play.noMistakes === undefined ? {} : { "mistakes.find": play.noMistakes }),
      ...(unturned === null ? {} : { transposeParams: unturned }),
    },
    statusbarText: (s, ui, target = null) =>
      `${progress(cx, s, target)}${powered(cx, s)}${selectedText(cx, s, ui)}${ui.deaths ? `   ${play.losses}: ${ui.deaths}` : ""}${ui.refused ? `   ${ui.refused}` : ""}`,
    textFormat: (s) =>
      positionText(play.draw, s, turnedOn(s.board), status(s) === "lost"),
    preferredTileSize: preferredTileOf(play.draw),
    ...painted,
    /** The board blinks on the move that loses it, its only flash. */
    flashLength: (from, to, dir) =>
      dir > 0 && status(from) === "ongoing" && status(to) === "lost" ? LOSS_BLINK_S : 0,
    computeSize: (p: Size, tileSize: number) => sizeOf(cx, inset, p, tileSize),
    newDrawState: (s, tileSize) => newDrawState(s.board, tileSize),
    ...returning(returnTime),
    animLength: (from, to, dir, { settled }) =>
      settled === true ? 0 : timed(moveTime, from, to, dir),
  } satisfies Partial<
    Game<BoardParams, State, PositionMove<M>, PositionUi, PositionDrawState>
  >;
}

/** The way back of a dragged piece let go of, in a drawing that shows it in
 * `time`. */
const returning = (time: number | null) =>
  time === null
    ? {}
    : { uiAnimLength: ({ returned }: PositionUi) => (returned === true ? time : 0) };

/** How long the move between `from` and `to` takes to show. An undo's line is
 * the later state's, the one it is undone from. */
const timed = <P extends Layers, B>(
  moveTime: ReturnType<typeof lookFor>["moveTime"],
  from: PositionState<P, B>,
  to: PositionState<P, B>,
  dir: number,
): number =>
  moveTime(to.board, from.position, to.position, dir, (dir < 0 ? from : to).via);

/** How many cells are selected, and what the move they make would add to the
 * score, as the status bar says them. */
function selectedText<P extends Layers, M extends Named, B, D extends string>(
  { play, on, selection }: PartsCx<P, M, B, D>,
  s: PositionState<P, B>,
  { selected }: PositionUi,
): string {
  const { gesture } = play;
  const { rulesOf } = on;
  if (!selected || selection === undefined || !("tap" in gesture)) return "";
  const found = selectingAt(gesture, rulesOf, selection, s, selected.at);
  const { score } = play;
  if (found === null || score === undefined)
    return `   Selected: ${selected.cells.length}`;
  const gain = rulesOf(s).play(s.position, found.made)[score][0] - s.position[score][0];
  return `   Selected: ${selected.cells.length} (${gain})`;
}

/** Where a board of cards lays its cards and a pick's buttons. */
function cardsOn<P extends Layers, M extends Named, B, D extends string>(
  { picking }: PartsCx<P, M, B, D>,
  draw: CardsDraw,
) {
  return cardsGrid<PositionState<P, B>, PositionDrawState>((s) =>
    cardsShape(draw, s.board.w * s.board.h, picking),
  );
}

/** A tap's input is target verbs, as a block's is with keys of its own, and a
 * held piece's and a line's are their own. */
function positionInput<P extends Layers, M extends Named, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
): PartsInput<P, M, B> {
  const { play, on, cards } = cx;
  const { gesture } = play;
  const { rulesOf } = on;
  if ("picks" in gesture) {
    // The compiler holds a pick to a board of cards, which lays its buttons.
    if (cards === null) throw new Error("position: a pick, and no cards");
    return pickInput(gesture, rulesOf, cardsOn(cx, cards));
  }
  if ("carries" in gesture) return holdInput(gesture, on);
  if ("aims" in gesture && on.tiledOf !== null)
    return sideAimInput(gesture, rulesOf, on.tiledOf);
  if ("aims" in gesture)
    return aimInput(
      gesture,
      rulesOf,
      "cells" in play.draw ? play.draw.cells.mover : null,
    );
  if ("lifts" in gesture)
    return liftInput(gesture, rulesOf, {
      along: "ropes" in play.draw ? ropeAt<P, B>(play.draw) : null,
      ownColors: ownColorsOf(cx.module, on.spaceOf),
    });
  if ("slides" in gesture) return slideInput(gesture, on);
  if ("block" in gesture) return blockInput(gesture, rulesOf);
  if ("puts" in gesture) {
    // The compiler holds points to be put where they are drawn.
    if (!("points" in play.draw)) throw new Error("position: a point, and none drawn");
    return pointsInput<P, M, B, PositionDrawState>(gesture, play.draw);
  }
  return tapped(cx, gesture);
}

/** Where `cx`'s board lays out the targets of a tap, where it is no grid:
 * a board of cards, or a pile of sticks. */
function laidOutOf<P extends Layers, M extends Named, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
) {
  const { play, cards } = cx;
  if (cards !== null) return { laidOut: cardsOn(cx, cards) };
  if ("sticks" in play.draw) {
    const noun = play.waits?.noun ?? "stick";
    return { laidOut: sticksGeometry<P, B, PositionDrawState>(play.draw, noun) };
  }
  return {};
}

/** A tap's target verbs, waiting where the board waits, with the keys of its
 * own beside them and its run over both. */
function tapped<P extends Layers, M extends Named, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
  tap: TapGesture,
): PartsInput<P, M, B> {
  const { play, on, selection, pieces } = cx;
  const { rulesOf } = on;
  type State = PositionState<P, B>;
  const { verbs, ...keys } = tapInput<P, M, B, D, PositionDrawState>(tap, rulesOf, {
    ...(play.wrap === true ? { wrap: true } : {}),
    ...(selection === undefined ? {} : { selection }),
    ...laidOutOf(cx),
  });
  const { waits } = play;
  const isLost = (s: State): boolean => rulesOf(s).lost(s.position);
  const snag = (s: State, { x, y }: Point): M | null => {
    if (pieces === null) return null;
    const pieceOf = (c: number): number => pieces.at(s.position, c);
    const piece = pieceOf(y * s.board.w + x);
    return (
      rulesOf(s)
        .moves(s.position)
        .find(
          (m) =>
            m.move === tap.otherwise &&
            pieceOf((m as unknown as Record<string, number>)[tap.tap]) === piece,
        ) ?? null
    );
  };
  const played: PartsInput<P, M, B> =
    waits === undefined || pieces === null
      ? { ...keys, ...playedByTargetVerbs(verbs) }
      : {
          ...keys,
          ...waitInput(verbs, pieces, waits.noun, {
            isLost,
            play: on.executeMove,
            snag,
          }),
        };
  const mover = "cells" in play.draw ? play.draw.cells.mover : null;
  const keyed =
    tap.keys === undefined
      ? played
      : keysBeside(played, aimInput(tap.keys, rulesOf, mover));
  if (tap.run === undefined) return keyed;
  return runInput(keyed, tap.run, rulesOf, (s: State, at: Point, ui: PositionUi) => {
    const made = verbs.primary.apply(s, at, ui);
    return made !== null && made !== UI_UPDATE;
  });
}

/** `own`, counting each move the player makes that loses the board. Undo and
 * Redo make no move, so neither changes the count. */
function countingLosses<P extends Layers, M extends Named, B, D extends string>(
  { status, executeMove }: PartsCx<P, M, B, D>["on"],
  own: PartsInput<P, M, B>,
): PartsInput<P, M, B> {
  return {
    ...own,
    newUi: (s) => ({ ...own.newUi(s), deaths: 0 }),
    interpretMove(s, ui, ds, p, button) {
      const made = own.interpretMove(s, ui, ds, p, button);
      if (made !== null && made !== UI_UPDATE)
        if (status(executeMove(s, made)) === "lost") ui.deaths = (ui.deaths ?? 0) + 1;
      return made;
    },
    uiCodec: lossCodec,
  };
}

/** How the tiles of a board drawn as tiles are turned, by its variations. */
function turnedOnOf(play: PlayedPosition<Layers, unknown, unknown, string>["play"]) {
  return (board: PositionBoard<unknown>) =>
    "tiles" in play.draw
      ? turnedOf(play.id, play.draw.tiles.layer, board.variations)
      : null;
}

/** Why the board is never turned on its side, where it is not: a tiling's
 * params turn it, or not, by its tiling. */
function unturnedOf(play: PlayedPosition<Layers, unknown, unknown, string>["play"]) {
  const gated = "pieces" in play.draw && play.draw.pieces.gate !== undefined;
  return gated
    ? GATED
    : isList(play.size) && play.size.tiles === undefined
      ? LISTED
      : (play.noTranspose ?? null);
}

/** The one axis a carried piece goes along, by the rules; `null` where the
 * game's gesture carries none. */
const axisOfCarried = <P extends Layers, M extends Named, B, D extends string>(
  gesture: PartsCx<P, M, B, D>["play"]["gesture"],
  { rulesOf, spaceOf }: PartsCx<P, M, B, D>["on"],
): AxisOf | null =>
  "carries" in gesture
    ? (s, alone, hold) => {
        // The look is type-erased, as the registry holds it.
        const state = s as PositionState<P, B>;
        return onlyAxis(gesture, rulesOf(state), spaceOf(state), alone as P, hold);
      }
    : null;

/** The color each string of a board of strings is tied to, a column at a time,
 * 0 for none; `null` on any other board. */
function ownColorsOf<P extends Layers, M extends Named, B, D extends string>(
  { play: { draw }, views }: PlayedPosition<P, M, B, D>,
  spaceOf: PartsCx<P, M, B, D>["on"]["spaceOf"],
): OwnColors | null {
  if (!("tubes" in draw) || draw.tubes.hangs === undefined) return null;
  const { hangs } = draw.tubes;
  return (s) => {
    // The look is type-erased, as the registry holds it.
    const { board, position } = s as PositionState<P, B>;
    const own = views?.(
      spaceOf(s as PositionState<P, B>),
      board.dealt,
      board.variations,
    )[hangs];
    if (own === undefined) throw new Error(`position: strings, and no view ${hangs}`);
    const colors = new Array<number>(board.w).fill(0);
    for (let v = 1; v <= MOST_COLORS; v++)
      for (const c of own(position, v)) colors[c % board.w] = v;
    return colors;
  };
}

/** How the board is drawn, as its look is made. */
function lookFor<P extends Layers, M extends Named, B, D extends string>(
  { module, play, on, picking }: PartsCx<P, M, B, D>,
  blocks: TurningBlocks | null,
) {
  const { gesture } = play;
  const { status, spaceOf } = on;
  const puts =
    "puts" in gesture
      ? ({ move }: { readonly move: unknown }) => {
          const made = move as Readonly<Record<string, number | string>>;
          if (made["move"] !== gesture.puts) return null;
          const [x, y, d] = gesture.at.map((b) => made[b] as number);
          return { point: made[gesture.point] as number, to: { x, y, d } };
        }
      : null;
  const { waveSource } = module;
  return lookOf(play.draw, {
    sliding: "slides" in gesture ? { ...allowedSlides(gesture, on), spaceOf } : null,
    network: module.network ?? null,
    blocks,
    waveSource:
      waveSource === undefined
        ? null
        : (board) => waveSource(describedSpace(module.units, board.w, board.h)),
    // The look is type-erased, as the registry holds it.
    lost: (s) => status(s as PositionState<P, B>) === "lost",
    rulesOn: (board) => on.rulesOnBoard(board as PositionBoard<B>),
    picking:
      picking === null
        ? null
        : {
            gesture: picking,
            rulesOn: (board) => on.rulesOnBoard(board as PositionBoard<B>),
          },
    tiledOf: on.tiledOf,
    puts,
    axisOf: axisOfCarried(gesture, on),
    ownColors: ownColorsOf(module, spaceOf),
  });
}

/** On a board of paths, or of places marked as waiting, whether its pieces
 * cannot all leave, as it was dealt: so a lost board, which Undo brings back,
 * is not one with no solution. Solve takes off those that are left. A piece
 * that leaves blocks nothing, so only a board that began with no solution has
 * none in play. */
function leavingOf<P extends Layers, M extends Named, B, D extends string>({
  play,
  on,
  paths,
  pieces,
}: PartsCx<P, M, B, D>): {
  mistakes?: NoSolutionProof<PositionState<P, B>>;
  solve?(
    start: PositionState<P, B>,
    s: PositionState<P, B>,
  ): SolveResult<PositionMove<M>>;
} {
  const { gesture } = play;
  const { rulesOf } = on;
  const left =
    paths !== null && "along" in gesture
      ? (p: P) => pathsLeft(paths, p)
      : paths === null && pieces !== null
        ? (p: P) => pieces.keys(p).size
        : null;
  if (left === null || !("tap" in gesture)) return {};
  return {
    // With a mistake check, the load asks Solve instead.
    ...(play.waits !== undefined
      ? {}
      : {
          mistakes: {
            noSolution: (s: PositionState<P, B>): boolean =>
              leavingLine(gesture.move, left, rulesOf(s), s.start) === null,
          },
        }),
    solve(_start: PositionState<P, B>, s: PositionState<P, B>) {
      const line = leavingLine(gesture.move, left, rulesOf(s), s.position);
      return line === null
        ? { ok: false, error: NO_SOLUTION }
        : { ok: true, move: { line } };
    },
  };
}

/** On a board of points, whether its lines can be drawn with none crossing, by
 * the planarity test, which is a proof. Solve places every point on such a
 * drawing, turned the way round that is nearest the board. */
function drawnOf<P extends Layers, M extends Named, B, D extends string>({
  play,
}: PartsCx<P, M, B, D>): {
  mistakes?: NoSolutionProof<PositionState<P, B>>;
  solve?(
    start: PositionState<P, B>,
    s: PositionState<P, B>,
    aux?: string,
  ): SolveResult<PositionMove<M>>;
} {
  const { gesture } = play;
  if (!("puts" in gesture && "points" in play.draw)) return {};
  const draw = play.draw.points;
  const [bx, by, bd] = gesture.at;
  const layoutOf = (s: PositionState<P, B>, aux?: string) => {
    const n = s.board.w;
    const extent = extentOf(n, draw.density);
    const joined = (s.board.dealt as Record<string, number[][]>)[draw.lines];
    return solvedLayout(n, extent, linesOf(joined), aux);
  };
  return {
    mistakes: { noSolution: (s) => layoutOf(s) === null },
    solve: (_start, s, aux) => {
      const layout = layoutOf(s, aux);
      if (layout === null) return { ok: false, error: NO_SOLUTION };
      const extent = extentOf(s.board.w, draw.density);
      const at = pointsOf(s.position, draw.at);
      const line = closestOrientation(layout, at, extent).map(
        ({ x, y, d }, i) =>
          ({ move: gesture.puts, [gesture.point]: i, [bx]: x, [by]: y, [bd]: d }) as M &
            PlayedMove<M>,
      );
      return { ok: true, move: { line } };
    },
  };
}

/** The Solve that places the board, checked as the move it makes is. */
function placingOf<P extends Layers, M extends Named, B, D extends string>(
  { play, on }: PartsCx<P, M, B, D>,
  finished: ReturnType<typeof statedFinish<P, B>>,
): {
  solve?(
    start: PositionState<P, B>,
    s: PositionState<P, B>,
    aux?: string,
  ): SolveResult<PositionMove<M>>;
} {
  const { places } = play;
  if (places === undefined) return {};
  return {
    solve(_start, s, aux) {
      if (finished === null)
        throw new Error("position: a board to place, and no finished one");
      const layers = finished.of(s, aux);
      if (layers === null) return { ok: false, error: SOLUTION_UNKNOWN };
      const place = Array.from(layers[places]);
      return on.placed(s, place) === null
        ? { ok: false, error: NO_SOLUTION }
        : { ok: true, move: { place } };
    },
  };
}

/** The mistakes are the marks that are not so, and the move that made one
 * takes it off. */
function checkedOf<P extends Layers, M extends Named, B, D extends string>({
  module,
  on,
  pieces,
}: PartsCx<P, M, B, D>): {
  mistakes?: MistakeCheck<PositionState<P, B>, PositionMove<M>, Wait>;
} {
  const { blockers } = module;
  if (pieces === null || blockers === undefined) return {};
  return {
    mistakes: {
      find: (s) =>
        falseWaits(pieces, s.position, s.waits, (key) =>
          blockers(s.position, on.spaceOf(s), s.board.dealt, key),
        ),
      clear: (_s, mistakes) => mistakes,
    },
  };
}

/** What a game's status bar and its solved message call the moves counted. */
const calledOf = ({
  counted,
}: Pick<PlayedPosition<Layers, Named, object, string>["play"], "counted">) =>
  counted ?? (["move", "moves"] as const);

/** How far the player is, as the status bar says it. */
function progress<P extends Layers, M extends Named, B, D extends string>(
  { play, paths, pieces }: PartsCx<P, M, B, D>,
  { count, position }: PositionState<P, B>,
  target: MoveTarget | null,
): string {
  if (play.left !== undefined && paths !== null)
    return `${play.left} left: ${pathsLeft(paths, position)}`;
  if (play.left !== undefined && pieces !== null)
    return `${play.left} left: ${pieces.keys(position).size}`;
  const score = play.score === undefined ? "" : `   Score: ${position[play.score][0]}`;
  const [, many] = calledOf(play);
  const aim =
    target === null ? "" : ` (${target.proved ? "min" : "par"} ${target.moves})`;
  const left = play.left === undefined ? 0 : gemsLeft(play.draw, position);
  const gems = left === 0 ? "" : `${play.left}: ${left}   `;
  return `${gems}${many[0].toUpperCase()}${many.slice(1)}: ${count}${aim}${score}`;
}

/** How many gems a drawing of cells shows. */
function gemsLeft(draw: PositionDraw, position: Layers): number {
  if (!("cells" in draw)) throw new Error("position: what is left, and no gems");
  return draw.cells.layers.reduce(
    (n, { layer, painters }) =>
      n + Array.from(position[layer]).filter((v) => painters[v] === "gem").length,
    0,
  );
}

/** How much of a network is lit, as the status bar says it. */
function powered<P extends Layers, M extends Named, B, D extends string>(
  { module, play, on }: PartsCx<P, M, B, D>,
  s: PositionState<P, B>,
): string {
  if (!("network" in play.draw) || module.network === undefined) return "";
  const lit = module.network.lit(s.position, on.spaceOf(s), s.board.dealt);
  return `   ${play.draw.network.count}: ${lit.length}/${s.board.w * s.board.h}`;
}

/** Throws where the board has more pieces told apart by color than there are
 * colors: past the last a slot is the hint's. */
function checkColored(
  draw: PositionDraw,
  bounds: () => Readonly<Record<string, readonly [number, number]>>,
): void {
  // The compiler holds a layer of colors to free values the ID writes.
  if ("colors" in draw) {
    const { layer, empty } = draw.colors;
    if (bounds()[layer][1] - (empty === undefined ? 0 : 1) >= MOST_COLORS)
      throw new Error(`position: more values than the ${MOST_COLORS} colors`);
  }
  if ("ropes" in draw && bounds()[draw.ropes.pegs][1] > 2 * MOST_ROPES)
    throw new Error(`position: more ropes than the ${MOST_ROPES} colors`);
}

/** A board as its desc deals it, and what a save holds of one played on. */
const boardOf = <P extends Layers, M extends Named, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
) => ({
  newState: newStateOf(module),
  played: positionPlayed<P, B>(module.play.unusedLayers),
});

/** The state a board of `module` starts as, read off its params and desc. */
function newStateOf<P extends Layers, M extends Named, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
) {
  const { play } = module;
  return (p: BoardParams, desc: string): PositionState<P, B> => {
    const { w, h } = p;
    // A board's sizes, and the tables its solid's rolls fill.
    const sizes = { ...p.sizes, ...rolledTables(play, p) };
    const variations = variationsOf(p);
    const sp = describedSpace(module.units, w, h);
    const shuffles = play.shuffles === undefined ? 0 : shufflesOf(play.shuffles, p);
    // The compiler holds `id` to write each of the position's layers, and all
    // the board deals; a setting gives each size beyond the grid's.
    const finished = () =>
      module.finishedLayers?.(sp, { ...sizes } as B, variations) ?? {};
    const bounds = () => module.valueBounds?.(sp, { ...sizes } as B) ?? {};
    checkColored(play.draw, bounds);
    const start = descValue(decodePosition(play.id, p, desc, finished, bounds));
    const position = start.position as P;
    return {
      board: {
        w,
        h,
        dealt: { ...sizes, ...start.dealt } as B,
        variations,
        shuffled: shuffles === 0 ? null : shuffles,
      },
      position,
      count: 0,
      carried: null,
      slid: null,
      block: null,
      start: position,
      waits: [],
      via: [],
    };
  };
}

/** The size of board `p` drawn at `tileSize`. */
function sizeOf<P extends Layers, M extends Named, B, D extends string>(
  { play, picking }: PartsCx<P, M, B, D>,
  inset: ReturnType<typeof borderOf>,
  p: Size,
  tileSize: number,
): Size {
  return "points" in play.draw
    ? pointsSize(play.draw, p.w, tileSize)
    : "sticks" in play.draw
      ? sticksSize(play.draw, p.w * p.h, tileSize)
      : "tubes" in play.draw
        ? tubesSize(tubeBoard(play.draw, p), tileSize)
        : "cards" in play.draw
          ? cardsLayout(cardsShape(play.draw, p.w * p.h, picking), tileSize).size
          : "tiling" in play.draw
            ? // A tiled board's size is its params', which name the tiling.
              tilingLayout(tilingOf(play, p as BoardParams), tileSize).size
            : "colors" in play.draw && play.draw.colors.bounds === "joined"
              ? joinedSize(p, tileSize)
              : positionSize(p, tileSize, inset);
}

/** What a deal reads of a planning game's module: the rules, what is dealt
 * and the planner whose search a deal asks, where it asks one. */
type DealtPosition<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
> = PlayedPosition<P, M, B, D> &
  Pick<BornPosition<P, M, B, D, string>, "relations" | "start"> &
  Partial<Pick<BornPosition<P, M, B, D, string>, "planner">>;

/** One board being dealt: the module dealing it, and what is dealt so far. */
interface Dealing<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
> {
  readonly module: DealtPosition<P, M, B, D>;
  readonly p: BoardParams;
  readonly sp: GridSpace;
  readonly dealt: B;
  readonly rng: RandomState;
}

/** A start dealt at random. */
function randomlyDealt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, p, sp, dealt, rng }: Dealing<P, M, B, D>,
  start: RandomStart,
  rules: PositionRules<P, M, D>,
): P {
  const bounds = module.valueBounds?.(sp, dealt)[start.random];
  if (bounds === undefined)
    throw new Error(`position: ${start.random} dealt at random, and no bounds`);
  return randomStart(start, bounds, rules, p.w * p.h, rng);
}

/** Cards dealt, and the size they are dealt to aim at, where the deal
 * aims at one. While the size is found, it is none. */
function cardsDealt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>({ module, p, sp, dealt, rng }: Dealing<P, M, B, D>, start: Cards) {
  const deal = () => dealtCards(start, module.play, p, p.w * p.h, rng);
  const { aim } = start;
  if (aim === null) return { position: cardsPosition<P>(start, deal()) };
  const { planner } = module;
  if (planner === undefined || !("folds" in planner))
    throw new Error("position: cards dealt to aim at a size, and no planner folds");
  const rules = module.rules(sp, { ...dealt, [aim.size]: 0 } as B, variationsOf(p));
  const made = (cards: Int32Array) =>
    folder(planner, cardsPosition<P>(start, cards), rules, 0).values();
  const { cards, size } = aimedCards(aim, p.diff, deal, made, rng);
  return {
    position: cardsPosition<P>(start, cards),
    sized: { [aim.size]: size },
  };
}

/** A start made, with the sizes the deal found for it. */
interface Started<P> {
  readonly position: P;
  readonly sized?: Readonly<Record<string, number>>;
}

/** The largest value of `layer`, which a start dealt from bounds needs. */
function mostOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>({ module, sp, dealt }: Dealing<P, M, B, D>, layer: string, how: string): number {
  const bounds = module.valueBounds?.(sp, dealt)[layer];
  if (bounds === undefined) throw new Error(`position: ${layer} ${how}, and no bounds`);
  return bounds[1];
}

/** Whether some line of moves sorts a start of balls, by the hint's planner
 * where it searches for one, so the hint never refuses a board as dealt. */
function sorterOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, sp, dealt }: Pick<Dealing<P, M, B, D>, "module" | "sp" | "dealt">,
  rules: PositionRules<P, M, D>,
): (position: P) => boolean {
  const { planner, views } = module;
  if (planner !== undefined && "reaches" in planner)
    return (position) => reacher<P, M, D>(planner, sp, position, rules).sorts();
  if (planner !== undefined && "mends" in planner) {
    if (views === undefined)
      throw new Error("position: a count of what is astray, and no views");
    const { search } = mender<P, M, D>(planner, sp, views(sp, dealt, []), rules);
    return (position) => search(position).outcome.kind === "found";
  }
  return () => true;
}

/** Balls shuffled into tubes, kept only where some line of moves sorts them. */
function sortedTubes<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, p, sp, dealt, rng }: Dealing<P, M, B, D>,
  rules: PositionRules<P, M, D>,
  layer: string,
  most: number,
): P {
  const sorts = sorterOf({ module, sp, dealt }, rules);
  const attempt = retryLimit("position: balls shuffled that its planner sorts");
  for (;;) {
    attempt();
    const position = { [layer]: tubesStart(p.w, p.h, most, rng) } as unknown as P;
    if (sorts(position)) return position;
    drawRejected("position: balls shuffled that nothing sorts");
  }
}

/** A start played backward from a finished board: unplayed, shuffled or
 * scrambled. */
function playedBack<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, p, sp, dealt, rng }: Dealing<P, M, B, D>,
  rules: PositionRules<P, M, D>,
  start: Unplay | Shuffle<P, M, B> | Scramble,
): P {
  if ("unplay" in start) {
    const { planner } = module;
    if (planner === undefined || !("pushes" in planner))
      throw new Error("position: a start unplayed, and no planner pushes");
    return unplayed<P>(start, planner, p.w, p.h, rng);
  }
  // The compiler holds a scrambled or shuffled game's moves to assign every
  // layer, so the finished layers, which it compiles, are a whole position.
  const finished = module.finishedLayers?.(sp, dealt, variationsOf(p)) as P;
  if ("times" in start) return shuffled(start, p, finished, { rules, sp, dealt }, rng);
  return scrambled(start, finished, rules, rng);
}

/** The starts made by laying values on an unplayed board. */
function laidOut<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  d: Dealing<P, M, B, D>,
  rules: PositionRules<P, M, D>,
  start: Exclude<
    DealtStart<P, M, B>,
    | Graph
    | Pile
    | RandomStart
    | Cards
    | { backward: unknown }
    | { tubes: unknown }
    | { split: unknown }
    | Movers
    | { tangle: unknown }
  >,
): Started<P> {
  const { module, p, sp, dealt, rng } = d;
  const { play } = module;
  if ("shaped" in start) {
    const grid = shapesStart(start, settingOf(play, p, start.by), sp, rng);
    return { position: { [start.shaped]: grid } as unknown as P };
  }
  if ("starts" in start) {
    const { by, from, starts } = start;
    const own = starts[(p.sizes?.[by] ?? from) - from];
    if ("carve" in own) return { position: carvedStart(own, play, p, rules, sp, rng) };
    const easier = module.rules(sp, { ...dealt, [by]: own.harder }, variationsOf(p));
    return { position: scatteredStart(own, play, p, { rules, easier }, sp, rng) };
  }
  if ("sprinkle" in start)
    return {
      position: sprinkled(start, sp, dealt, rng, tileClasses(play, p)),
    };
  if ("carve" in start)
    return { position: carvedStart(start, play, p, rules, sp, rng) };
  if ("lay" in start) return { position: laidStart(start, rules, sp, dealt, rng) };
  if ("arrange" in start)
    return { position: arranged(start, rules, sp, dealt, p.w * p.h, rng) };
  return { position: playedBack(d, rules, start) };
}

/** What the planner `merges` finds of a board, under the rules `rules`. */
function mergerOf<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { planner }: Pick<DealtPosition<P, M, B, D>, "planner">,
  rules: PositionRules<P, M, D>,
) {
  if (planner === undefined || !("merges" in planner))
    throw new Error("position: a split board, and no planner merges");
  return merger<P, M, D>(planner, rules);
}

/** A board split from one number, of one way to finish and of its tier. */
function splitDealt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  { module, p, rng }: Dealing<P, M, B, D>,
  rules: PositionRules<P, M, D>,
  start: Split,
): Started<P> {
  const planner = mergerOf(module, rules);
  const of = (values: Float64Array) => ({ [start.split]: values }) as unknown as P;
  const judge = {
    oneWay: (values: Float64Array) => planner.ways(of(values), 2) === 1,
    lookedAhead: (values: Float64Array) => planner.lookedAhead(of(values)),
  };
  const values = splitStart(start, p.w, p.h, p.diff, judge, rng);
  return { position: of(values) };
}

/** Hooked ropes, `ropes` of them, dealt as `start` says for the board's
 * settings. */
function ropesDealt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(d: Dealing<P, M, B, D>, start: Ropes, ropes: number): P {
  const { module, p, rng } = d;
  const { homes, fixes } = start;
  const asked = {
    w: p.w,
    h: p.h,
    ropes,
    homes: homes !== undefined && mostOf(d, homes, "dealt as sockets") > 0,
    fixed: fixes === undefined ? 0 : fixes.shares[settingOf(module.play, p, fixes.by)],
  };
  return ropesStart(start, asked, rng) as P;
}

/** Movers put down among walls, and the goal, as many slides off as the
 * params say. */
function moversDealt<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(d: Dealing<P, M, B, D>, start: Movers): Started<P> {
  const { module, p, rng } = d;
  const { w, h } = p;
  const slides = settingOf(module.play, p, start.slides);
  const { floor, at, goal } = dealtMovers(
    {
      w,
      h,
      movers: mostOf(d, start.movers, "dealt as movers"),
      slides,
      corners: Math.round((w * h) / start.corner),
      walk: start.walk,
    },
    rng,
  );
  const on = (cells: readonly number[]): Int32Array => {
    const layer = new Int32Array(w * h);
    for (const [i, c] of cells.entries()) layer[c] = i + 1;
    return layer;
  };
  const position = {
    [start.movers]: on(at),
    [start.walls]: wallsOf(floor),
    [start.goal]: on([goal]),
  } as unknown as P;
  return { position };
}

/** The position `start` deals, a start that is no graph. */
function startedBy<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  d: Dealing<P, M, B, D>,
  rules: PositionRules<P, M, D>,
  start: Exclude<DealtStart<P, M, B>, Graph | Pile>,
): Started<P> {
  if ("random" in start) return { position: randomlyDealt(d, start, rules) };
  if ("cards" in start) return cardsDealt(d, start);
  if ("backward" in start) {
    const most = mostOf(d, start.backward, "built backward");
    return { position: backwardStart<P>(start, d.p.w, d.p.h, most, d.rng) };
  }
  if ("tubes" in start) {
    const most = mostOf(d, start.tubes, "dealt in tubes");
    return { position: sortedTubes(d, rules, start.tubes, most) };
  }
  if ("split" in start) return splitDealt(d, rules, start);
  if ("movers" in start) return moversDealt(d, start);
  if ("tangle" in start) {
    const ropes = mostOf(d, start.ropes, "dealt as ropes") / 2;
    return { position: ropesDealt(d, start, ropes) };
  }
  return laidOut(d, rules, start);
}

/** How `module` deals a board: its desc, and the grown tree's wires where it
 * has one. */
export function positionDeal<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(
  module: DealtPosition<P, M, B, D>,
): (p: BoardParams, rng: RandomState) => { desc: string; aux?: string } {
  const { play, start } = module;
  return (p, rng) => {
    const { w, h } = p;
    const variations = variationsOf(p);
    const sp = describedSpace(module.units, w, h);
    const relations = dealRelations(module.relations(sp), play, p, w * h, rng);
    const dealt = { ...p.sizes, ...rolledTables(play, p), ...relations } as B;
    if ("times" in start && start.tree !== null) {
      const { tree } = start;
      const dealtOf = (across: Across) => ({ ...dealt, [tree.across]: across }) as B;
      const on = (across: Across) => {
        const own = dealtOf(across);
        return { rules: module.rules(sp, own, variations), dealt: own };
      };
      const made = shuffledTree(start, tree, p, on, sp, rng);
      const { position, across, wires } = made;
      const own = dealtOf(across) as object;
      const board = { position, dealt: own, variations };
      return { desc: encodePosition(play.id, w, board), aux: wires.join() };
    }
    if ("graph" in start) {
      const { joined, solved } = dealtGraph(start, w * h, rng);
      // The ID lays the start, so it writes the lines alone.
      const own = { ...dealt, [start.graph]: joined } as object;
      const board = { position: {}, dealt: own, variations };
      const aux = writeLayout(solved);
      return { desc: encodePosition(play.id, w, board), aux };
    }
    if ("pile" in start) {
      const position =
        "dots" in start ? ropedStart(start, w * h, rng) : piledStart(start, w * h, rng);
      const board = { position, dealt: dealt as object, variations };
      return { desc: encodePosition(play.id, w, board) };
    }
    const rules = module.rules(sp, dealt, variations);
    const started = startedBy({ module, p, sp, dealt, rng }, rules, start);
    const { sized = {}, ...made } = started;
    const board = { ...made, dealt: { ...dealt, ...sized } as object, variations };
    return { desc: encodePosition(play.id, w, board) };
  };
}

/** What a game's tiers are, or `null` where its deal aims at none: of cards
 * dealt, the count of moves its size is made in; of a split board, how many
 * merges have to be looked ahead for. A board is solved at a tier where that is
 * within the tier's. */
function tiersBy<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  id: string,
  module: BornPosition<P, M, B, D, R>,
  on: ReturnType<typeof playOf<P, M, B, D>>,
  newState: (p: BoardParams, desc: string) => PositionState<P, B>,
): DifficultyContract<BoardParams> | null {
  const { start, planner } = module;
  if ("split" in start && start.ahead.length > 0)
    return {
      solveAtCap(p, desc, cap) {
        const s = newState(p, desc);
        const merges = mergerOf(module, on.rulesOf(s));
        if (merges.find(s.position).kind === "lost") return "impossible";
        const n = merges.lookedAhead(s.position);
        return n !== null && splitTier(start, n) <= cap ? "solved" : "unsolved";
      },
    };
  const aim = "cards" in start ? start.aim : null;
  if (aim === null || !("folds" in planner)) return null;
  return {
    solveAtCap(p, desc, cap) {
      const s = newState(p, desc);
      const goal = planner.goal(on.spaceOf(s), s.board.dealt as never);
      const fewest = folder(planner, s.position, on.rulesOf(s), goal).fewest();
      const most = aim.fewest[cap];
      if (most === undefined) throw new Error(`${id}: no tier ${cap}`);
      if (fewest === null) return "impossible";
      return fewest <= most ? "solved" : "unsolved";
    },
  };
}

/** The whole game `module` compiles. */
export function positionGame<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
  R extends string,
>(
  id: string,
  module: BornPosition<P, M, B, D, R>,
): Game<
  BoardParams,
  PositionState<P, B>,
  PositionMove<M>,
  PositionUi,
  PositionDrawState,
  unknown,
  unknown,
  R
> {
  const { play, start } = module;
  const on = playOf(id, module);
  const finished =
    "times" in start && start.tree !== null
      ? grownFinish(start.tree, on.rulesOf)
      : statedFinish(module, on.spaceOf);
  const parts = positionParts(id, module, on, finished);
  const waitingOf = () => {
    const pieces = piecesOf(play);
    const { blockers } = module;
    if (pieces === null || blockers === undefined) return null;
    const blockersOf = (s: PositionState<P, B>, key: number) =>
      blockers(s.position, on.spaceOf(s), s.board.dealt, key);
    return { pieces, blockersOf };
  };
  const planned = positionHint<P, M, B, D, R>(
    module,
    { ...on, verbs: parts.targetVerbs ?? null },
    {
      gesture: play.gesture,
      draw: play.draw,
      roles: play.hintMarks,
      waiting: waitingOf(),
      finished,
      id: play.id,
    },
  );
  const { noSolution: planProof, targetOf, ...hinted } = planned;
  const solve = parts.solve ?? hinted.solve;
  if (solve === undefined) throw new Error(`${id}: nothing solves it`);
  const difficulty = tiersBy(id, module, on, parts.newState);
  return {
    ...parts,
    newDesc: positionDeal(module),
    ...hinted,
    solve,
    ...targetsOf(play, on.status, targetOf),
    // A pasted board is held to the tiers where there are any.
    deal:
      difficulty === null
        ? { finishesByDeduction: nothingToDeduce }
        : { tiers: difficulty },
    ...mistakesOf(id, parts.mistakes, planProof),
  };
}

/** The moves a game's player may aim at: the planner's line from the board as
 * dealt, or the shuffle that made it where that is shorter. */
function targetsOf<P extends Layers, B>(
  play: PlayedPosition<P, Named, B, string>["play"],
  status: (s: PositionState<P, B>) => GameStatus,
  planned?: (dealt: PositionState<P, B>, aux?: string) => MoveTarget | null,
): Pick<
  Game<BoardParams, PositionState<P, B>, unknown, unknown, unknown>,
  "moveTarget"
> {
  if (planned === undefined && play.shuffles === undefined) return {};
  return {
    moveTarget: {
      called: calledOf(play),
      count: (s) => s.count,
      of(dealt, aux) {
        // A board typed in may start finished, or lost.
        if (status(dealt) !== "ongoing") return null;
        const line = planned?.(dealt, aux) ?? null;
        const { shuffled } = dealt.board;
        return shuffled === null || (line !== null && line.moves <= shuffled)
          ? line
          : { moves: shuffled, proved: false };
      },
    },
  };
}

/** A game's mistake check where it has one, else its proofs that a board has
 * no solution as one. */
function mistakesOf<S, M, Mistake>(
  id: string,
  own?: Mistakes<S, M, Mistake>,
  planProof?: (s: S) => boolean | MarkedDeadEnd,
): { mistakes?: Mistakes<S, M, Mistake> } {
  if (own?.find !== undefined) {
    if (planProof !== undefined)
      throw new Error(`${id}: a mistake check and a proof of no solution`);
    return { mistakes: own };
  }
  const proofs = [own?.noSolution, planProof].filter((proof) => proof !== undefined);
  if (proofs.length === 0) return {};
  return {
    mistakes: {
      // The first proof that holds, with its words where it has them.
      noSolution: (s) =>
        proofs.reduce<boolean | MarkedDeadEnd>(
          (found, proof) => found || proof(s),
          false,
        ),
    },
  };
}
