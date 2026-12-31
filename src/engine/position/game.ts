/**
 * A planning game built from its compiled description: `fillGame`'s
 * counterpart, on the position board (`board.ts`). The compiler writes the
 * module that calls this and registers the game (`describe/sources.ts`,
 * `gameModule`), which typechecks only where the description states all a game
 * needs.
 */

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
import { LISTED } from "../contract/sections.ts";
import { NO_SOLUTION, SOLUTION_UNKNOWN } from "../contract/solve-failure.ts";
import type { MoveTarget, Point } from "../contract/types.ts";
import { transposeDimensions } from "../game-id/params.ts";
import { variationsOf } from "../game-id/settings/flag.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { positionCallouts } from "../hint/callouts.ts";
import { lossCodec } from "../input/loss-count.ts";
import { playedByTargetVerbs } from "../input/target-verb.ts";
import { closestOrientation, solvedLayout } from "../points/layout.ts";
import { extentOf, linesOf, pointsOf } from "../points/points.ts";
import { LOSS_BLINK_S } from "../render/win-wave.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import type { Layers, PositionRules, RelationDeal } from "../solve/position-runtime.ts";
import { aimInput, keysBeside } from "./aim-input.ts";
import type { TurningBlocks } from "./block-draw.ts";
import { blockInput } from "./block-input.ts";
import {
  type NamedMove,
  type PlayedMove,
  type PositionBoard,
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { liftInput } from "./carry-input.ts";
import { positionDeal } from "./deal.ts";
import { decodePosition, type PositionSegment, turnedOf } from "./desc.ts";
import type { Drawing, DrawnGame } from "./drawings/drawing.ts";
import { drawingBy } from "./drawings/registry.ts";
import { type Finished, statedFinish } from "./finished.ts";
import { type PlannedModule, positionHint } from "./hint.ts";
import { holdInput } from "./hold.ts";
import {
  type PositionGesture,
  type PositionUi,
  selectingAt,
  type TapGesture,
  tapInput,
} from "./input.ts";
import { onlyAxis } from "./journey.ts";
import type { PoweredNetwork } from "./network.ts";
import {
  type DealRoom,
  isList,
  type PositionParams,
  type PositionPreset,
  positionParams,
} from "./params.ts";
import { leavingLine, pathsLeft } from "./paths.ts";
import { pickInput } from "./pick-input.ts";
import type { AxisOf } from "./pieces.ts";
import type { PositionPlay } from "./play.ts";
import { positionPlayed } from "./played.ts";
import type { PointsStepOf } from "./points-draw.ts";
import { pointsInput } from "./points-input.ts";
import { borderOf, type PositionDrawState } from "./render.ts";
import { boardTiling, rolledTables, type SolidTiled } from "./rolls.ts";
import { runInput } from "./run-input.ts";
import { shufflesOf } from "./shuffle-deal.ts";
import { sideAimInput } from "./side-aim-input.ts";
import { allowedSlides, slideInput } from "./slide-input.ts";
import { type StartKind, startModule } from "./start.ts";
import { type DealtStart, startKind } from "./starts.ts";
import { waitInput } from "./wait-input.ts";
import { falseWaits, pathPieces, placePieces, type Wait } from "./waits.ts";

/** What a planning game's compiled module holds of how it is played. */
export interface PlayedPosition<P extends Layers, M, B, D extends string>
  extends PositionModule<P, M, B, D> {
  readonly play: PositionPlay;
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

/** The room `module`'s deal needs, which its params refuse a board short of,
 * where the deal says so. */
function roomOf<P extends Layers, M, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
): DealRoom | null {
  const { start } = module;
  if (start === undefined) return null;
  return startKind(start).room?.(start, startModule(module)) ?? null;
}

/** The board `module` is played on, its held pieces' journeys included. */
const playedOn = <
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

/** That board, and how it is drawn. */
const playOf = <P extends Layers, M extends NamedMove, B, D extends string>(
  id: string,
  module: PlayedPosition<P, M, B, D>,
) => {
  const on = playedOn(id, module);
  return { ...on, drawing: drawingBy(module.play.draw, drawnGame(module, on)) };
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

/** What the parts of a planning game read of its module and its board. */
interface PartsCx<P extends Layers, M extends NamedMove, B, D extends string> {
  readonly module: PlayedPosition<P, M, B, D>;
  readonly play: PlayedPosition<P, M, B, D>["play"];
  readonly on: ReturnType<typeof playOf<P, M, B, D>>;
  /** The cells a press selects, where the gesture's press selects first. */
  readonly selection?: (s: PositionState<P, B>, at: number) => readonly number[];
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
function partsCx<P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  on: PartsCx<P, M, B, D>["on"],
): PartsCx<P, M, B, D> {
  const { play, selection: selectionOf } = module;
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
    paths: pathsOf(play),
    pieces: piecesOf(play),
  };
}

/** How `cx`'s game reads input, and what the app is told of it. */
function inputHooks<P extends Layers, M extends NamedMove, B, D extends string>(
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
export function positionParts<
  P extends Layers,
  M extends NamedMove,
  B,
  D extends string,
>(
  id: string,
  module: PlayedPosition<P, M, B, D>,
  on = playOf(id, module),
  finished = statedFinish(module, on.spaceOf),
) {
  const { play } = module;
  const { rulesOf, executeMove, status, drawing } = on;
  type State = PositionState<P, B>;
  const { paramsOf, ...params } = positionParams(play, roomOf(module));
  const cx = partsCx(module, on);
  const { moveTime, returnTime = null, paletteScheme } = drawing;
  const unturned = drawing.unturned ?? unturnedOf(play);
  return {
    id,
    ...params,
    menu: menuOf(play, paramsOf, params.encodeParams),
    ...(unturned !== null || isList(play.size)
      ? {}
      : { transposeParams: transposeDimensions<BoardParams>() }),
    ...boardOf(module, drawing),
    ...inputHooks(cx),
    executeMove,
    status,
    ...leavingOf(cx),
    ...placingOf(cx, finished),
    ...drawnOf(cx),
    ...checkedOf(cx),
    callouts: positionCallouts(rulesOf, (s: State) => s.position, drawing.callouts),
    notApplicable: {
      ...(play.noMistakes === undefined ? {} : { "mistakes.find": play.noMistakes }),
      ...(unturned === null ? {} : { transposeParams: unturned }),
    },
    ...targetsOf(play),
    statusParts: (s, ui) => partsSaid(cx, s, ui),
    textFormat: (s) => drawing.text(s, status(s) === "lost"),
    preferredTileSize: drawing.preferredTile,
    ...(paletteScheme === undefined ? {} : { paletteScheme }),
    colors: drawing.colors,
    // The mistakes a frame marks are the ones this game's own check finds.
    redraw: (dr, ds, frame) =>
      drawing.redraw(dr, ds, frame as Parameters<Drawing["redraw"]>[2]),
    /** The board blinks on the move that loses it, its only flash. */
    flashLength: (from, to, dir) =>
      dir > 0 && status(from) === "ongoing" && status(to) === "lost" ? LOSS_BLINK_S : 0,
    computeSize: drawing.size,
    newDrawState: (s, tileSize) => drawing.newDrawState(s.board, tileSize),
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
  moveTime: Drawing["moveTime"],
  from: PositionState<P, B>,
  to: PositionState<P, B>,
  dir: number,
): number =>
  moveTime(to.board, from.position, to.position, dir, (dir < 0 ? from : to).via);

/** How many cells are selected, and what the move they make would add to the
 * score, as the status bar says them. */
function selectedText<P extends Layers, M extends NamedMove, B, D extends string>(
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
    return `Selected: ${selected.cells.length}`;
  const gain = rulesOf(s).play(s.position, found.made)[score][0] - s.position[score][0];
  return `Selected: ${selected.cells.length} (${gain})`;
}

/** A tap's input is target verbs, as a block's is with keys of its own, and a
 * held piece's and a line's are their own. */
function positionInput<P extends Layers, M extends NamedMove, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
): PartsInput<P, M, B> {
  const { play, on } = cx;
  const { gesture } = play;
  const { rulesOf, drawing } = on;
  if ("picks" in gesture) {
    // The compiler holds a pick to a board of cards, which lays its buttons.
    if (drawing.targets === null) throw new Error("position: a pick, and no cards");
    return pickInput(gesture, rulesOf, drawing.targets);
  }
  if ("carries" in gesture) return holdInput(gesture, on);
  if ("aims" in gesture && on.tiledOf !== null)
    return sideAimInput(gesture, rulesOf, on.tiledOf);
  if ("aims" in gesture) return aimInput(gesture, rulesOf, drawing.token ?? null);
  if ("lifts" in gesture)
    return liftInput(gesture, rulesOf, {
      along: drawing.pressed ?? null,
      ownColors: drawing.ownColors ?? null,
    });
  if ("slides" in gesture) return slideInput(gesture, on);
  if ("block" in gesture) return blockInput(gesture, rulesOf);
  if ("puts" in gesture) {
    // The compiler holds points to be put where they are drawn.
    const { points } = drawing;
    if (points === undefined) throw new Error("position: a point, and none drawn");
    return pointsInput<P, M, B, PositionDrawState>(gesture, { points });
  }
  return tapped(cx, gesture);
}

/** A tap's target verbs, waiting where the board waits, with the keys of its
 * own beside them and its run over both. */
function tapped<P extends Layers, M extends NamedMove, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
  tap: TapGesture,
): PartsInput<P, M, B> {
  const { play, on, selection, pieces } = cx;
  const { rulesOf, drawing } = on;
  type State = PositionState<P, B>;
  const { verbs, ...keys } = tapInput<P, M, B, D, PositionDrawState>(tap, rulesOf, {
    ...(play.wrap === true ? { wrap: true } : {}),
    ...(selection === undefined ? {} : { selection }),
    ...(drawing.targets === null ? {} : { laidOut: drawing.targets }),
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
  const keyed =
    tap.keys === undefined
      ? played
      : keysBeside(played, aimInput(tap.keys, rulesOf, drawing.token ?? null));
  if (tap.run === undefined) return keyed;
  return runInput(keyed, tap.run, rulesOf, (s: State, at: Point, ui: PositionUi) => {
    const made = verbs.primary.apply(s, at, ui);
    return made !== null && made !== UI_UPDATE;
  });
}

/** `own`, counting each move the player makes that loses the board. Undo and
 * Redo make no move, so neither changes the count. */
function countingLosses<P extends Layers, M extends NamedMove, B, D extends string>(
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

/** Why the board is never turned on its side, where its shape or its rules
 * keep it from it: a tiling's params turn it, or not, by its tiling. */
const unturnedOf = (play: PlayedPosition<Layers, unknown, unknown, string>["play"]) =>
  isList(play.size) && play.size.tiles === undefined
    ? LISTED
    : (play.noTranspose ?? null);

/** The one axis a carried piece goes along, by the rules; `null` where the
 * game's gesture carries none. */
const axisOfCarried = <P extends Layers, M extends NamedMove, B, D extends string>(
  gesture: PartsCx<P, M, B, D>["play"]["gesture"],
  { rulesOf, spaceOf }: ReturnType<typeof playedOn<P, M, B, D>>,
): AxisOf | null =>
  "carries" in gesture
    ? (s, alone, hold) => {
        // The look is type-erased, as the registry holds it.
        const state = s as PositionState<P, B>;
        return onlyAxis(gesture, rulesOf(state), spaceOf(state), alone as P, hold);
      }
    : null;

/** The move of a step that puts a point; `null` where the game's gesture puts
 * none. */
const putsOf = (gesture: PositionGesture): PointsStepOf | null =>
  "puts" in gesture
    ? ({ move }) => {
        const made = move as Readonly<Record<string, number | string>>;
        if (made["move"] !== gesture.puts) return null;
        const [x, y, d] = gesture.at.map((b) => made[b] as number);
        return { point: made[gesture.point] as number, to: { x, y, d } };
      }
    : null;

/** What the drawing of `module`'s board reads of the game, on `on`. The
 * drawing is type-erased, as the registry holds it. */
function drawnGame<P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  on: ReturnType<typeof playedOn<P, M, B, D>>,
): DrawnGame {
  const { play, waveSource, views } = module;
  const { gesture } = play;
  const { status, spaceOf, rulesOf, tiledOf } = on;
  const rulesOn = (board: PositionBoard<unknown>) =>
    on.rulesOnBoard(board as PositionBoard<B>);
  return {
    inset: borderOf(gesture),
    sliding: "slides" in gesture ? { ...allowedSlides(gesture, on), spaceOf } : null,
    blocks:
      "block" in gesture
        ? { gesture, rulesOf: rulesOf as unknown as TurningBlocks["rulesOf"] }
        : null,
    picking: "picks" in gesture ? { gesture, rulesOn } : null,
    puts: putsOf(gesture),
    axisOf: axisOfCarried(gesture, on),
    network: module.network ?? null,
    waveSource:
      waveSource === undefined
        ? null
        : (board) => waveSource(describedSpace(module.units, board.w, board.h)),
    noun: play.waits?.noun ?? null,
    lost: (s) => status(s as PositionState<P, B>) === "lost",
    rulesOn,
    spaceOf: (s) => spaceOf(s as PositionState<P, B>),
    viewsOf:
      views === undefined
        ? null
        : (s) => {
            const { board } = s as PositionState<P, B>;
            const sp = spaceOf(s as PositionState<P, B>);
            const named = views(sp, board.dealt, board.variations);
            return named as ReturnType<NonNullable<DrawnGame["viewsOf"]>>;
          },
    turnedOf: (layer, board) => turnedOf(play.id, layer, board.variations),
    tiled: tiledOf === null ? null : { by: (p) => tilingOf(play, p), of: tiledOf },
  };
}

/** On a board of paths, or of places marked as waiting, whether its pieces
 * cannot all leave, as it was dealt: so a lost board, which Undo brings back,
 * is not one with no solution. Solve takes off those that are left. A piece
 * that leaves blocks nothing, so only a board that began with no solution has
 * none in play. */
function leavingOf<P extends Layers, M extends NamedMove, B, D extends string>({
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
function drawnOf<P extends Layers, M extends NamedMove, B, D extends string>({
  play,
  on,
}: PartsCx<P, M, B, D>): {
  mistakes?: NoSolutionProof<PositionState<P, B>>;
  solve?(
    start: PositionState<P, B>,
    s: PositionState<P, B>,
    aux?: string,
  ): SolveResult<PositionMove<M>>;
} {
  const { gesture } = play;
  const { points: draw } = on.drawing;
  if (!("puts" in gesture) || draw === undefined) return {};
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
function placingOf<P extends Layers, M extends NamedMove, B, D extends string>(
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
function checkedOf<P extends Layers, M extends NamedMove, B, D extends string>({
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
}: Pick<PlayedPosition<Layers, NamedMove, object, string>["play"], "counted">) =>
  counted ?? (["move", "moves"] as const);

/** What the status bar says beside the moves. */
const partsSaid = <P extends Layers, M extends NamedMove, B, D extends string>(
  cx: PartsCx<P, M, B, D>,
  s: PositionState<P, B>,
  ui: PositionUi,
): readonly string[] => {
  const { score, losses } = cx.play;
  return [
    leftSaid(cx, s.position),
    score === undefined ? "" : `Score: ${s.position[score][0]}`,
    cx.on.drawing.said?.(s) ?? "",
    selectedText(cx, s, ui),
    ui.deaths ? `${losses}: ${ui.deaths}` : "",
    ui.refused ?? "",
  ];
};

/** What is left to take, as the status bar says it. */
function leftSaid<P extends Layers, M extends NamedMove, B, D extends string>(
  { play, on, paths, pieces }: PartsCx<P, M, B, D>,
  position: P,
): string {
  if (play.left === undefined) return "";
  if (paths !== null) return `${play.left} left: ${pathsLeft(paths, position)}`;
  if (pieces !== null) return `${play.left} left: ${pieces.keys(position).size}`;
  const left = on.drawing.left?.(position);
  if (left === undefined) throw new Error("position: what is left, and no gems");
  return left === 0 ? "" : `${play.left}: ${left}`;
}

/** A board as its desc deals it, and what a save holds of one played on. */
const boardOf = <P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  drawing: Drawing,
) => ({
  newState: newStateOf(module, drawing),
  played: positionPlayed<P, B>(module.play.unusedLayers),
});

/** The state a board of `module` starts as, read off its params and desc. */
function newStateOf<P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  drawing: Drawing,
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
    drawing.checkColors?.(bounds);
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

/** What `module`'s tiers are, or `null` where its deal aims at none. */
function tiersBy<P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  start: object,
  { rulesOf, spaceOf }: ReturnType<typeof playOf<P, M, B, D>>,
  newState: (p: BoardParams, desc: string) => PositionState<P, B>,
): DifficultyContract<BoardParams> | null {
  const judge = startKind(start).tiers?.(start, startModule(module)) ?? null;
  if (judge === null) return null;
  return {
    solveAtCap(p, desc, cap) {
      const s = newState(p, desc);
      const board = {
        position: s.position,
        sp: spaceOf(s),
        dealt: s.board.dealt as object,
        // The start's kind is type-erased, as the registry holds it.
        rules: rulesOf(s) as unknown as PositionRules<Layers, NamedMove>,
      };
      return judge(board, cap);
    },
  };
}

/** The finished board, by the deal where that makes it. */
function finishBy<P extends Layers, M extends NamedMove, B, D extends string>(
  module: PlayedPosition<P, M, B, D>,
  start: object,
  { rulesOf, spaceOf }: ReturnType<typeof playOf<P, M, B, D>>,
): Finished<PositionState<P, B>> | null {
  const made = startKind(start).finish?.(
    start,
    // The start's kind is type-erased, as the registry holds it.
    rulesOf as unknown as Parameters<NonNullable<StartKind<object>["finish"]>>[1],
  );
  return (
    (made as Finished<PositionState<P, B>> | null) ?? statedFinish(module, spaceOf)
  );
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
  const finished = finishBy(module, start, on);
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
      drawing: on.drawing,
      roles: play.hintMarks,
      waiting: waitingOf(),
      finished,
      id: play.id,
    },
  );
  const { noSolution: planProof, targetOf, ...hinted } = planned;
  const solve = parts.solve ?? hinted.solve;
  if (solve === undefined) throw new Error(`${id}: nothing solves it`);
  const difficulty = tiersBy(module, start, on, parts.newState);
  return {
    ...parts,
    newDesc: positionDeal({
      ...startModule(module),
      relations: module.relations,
      start,
    }),
    ...hinted,
    solve,
    ...targetsOf(play, targetOf),
    // A pasted board is held to the tiers where there are any.
    deal:
      difficulty === null
        ? { finishesByDeduction: nothingToDeduce }
        : { tiers: difficulty },
    ...mistakesOf(id, parts.mistakes, planProof),
  };
}

/** The moves counted, and what the player may aim at: the planner's line, or
 * fewer where the shuffle that made the board is. */
function targetsOf<P extends Layers, B>(
  play: PlayedPosition<P, NamedMove, B, string>["play"],
  planned?: (dealt: PositionState<P, B>, aux?: string) => MoveTarget | null,
): Pick<
  Game<BoardParams, PositionState<P, B>, unknown, unknown, unknown>,
  "moveTarget"
> {
  return {
    moveTarget: {
      called: calledOf(play),
      count: (s) => s.count,
      of: (dealt, aux) => planned?.(dealt, aux) ?? null,
      within: (dealt) => dealt.board.shuffled,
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
