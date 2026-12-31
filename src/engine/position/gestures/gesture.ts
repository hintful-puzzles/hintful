/**
 * What a gesture is to a planning game: a record in this directory, under the
 * key a description's gesture is told by, which `registry.ts` lists. The game,
 * its drawing, its hint and its planners ask the record for everything that
 * differs between gestures, and name none.
 */

import type { Game, GameInput, GamePref } from "../../contract/game.ts";
import type { Point, PointerAction } from "../../contract/types.ts";
import type { BoardParams } from "../../game-id/settings/setting.ts";
import { drag } from "../../input/hint-gesture.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import type { BlockGesture } from "../block-input.ts";
import type {
  NamedMove,
  PositionBoard,
  PositionMove,
  PositionState,
} from "../board.ts";
import type { Drawing, ShownGesture } from "../drawings/drawing.ts";
import type { PositionUi, Selection } from "../input.ts";
import type { CarryingMove } from "../journey.ts";
import type { SlidingMove } from "../line-slide.ts";
import type { PointMove } from "../points-input.ts";
import { border, type PositionDrawState } from "../render.ts";
import type { SolidTiled } from "../rolls.ts";
import type { WaitPieces } from "../waits.ts";

/** What a gesture reads of its game besides what it is told, each `null` where
 * the game has none. */
export interface GestureGame<P extends Layers, M, B, D extends string> {
  rulesOf(s: PositionState<P, B>): PositionRules<P, M, D>;
  rulesOnBoard(board: PositionBoard<B>): PositionRules<P, M, D>;
  spaceOf(s: PositionState<P, B>): GridSpace;
  executeMove(s: PositionState<P, B>, m: PositionMove<M>): PositionState<P, B>;
  /** The tiles a tiled board lies on. */
  readonly tiledOf: ((s: PositionState<P, B>) => SolidTiled) | null;
  /** The cells a press selects, where it selects first. */
  readonly selection: Selection<P, B> | null;
  /** The pieces the player marks between, and what the controls call one. */
  readonly waits: { readonly noun: string; readonly pieces: WaitPieces } | null;
  /** Whether the cursor wraps round the board's edges. */
  readonly wrap: boolean;
}

/** The moves a gesture makes that are not one compiled move by its name, each
 * `null` where it makes none. */
export interface BoardMoves {
  /** The journeys of a held piece. */
  readonly carrying: CarryingMove | null;
  /** The slides of a line. */
  readonly sliding: SlidingMove | null;
  /** The moves of a block, which the board remembers the last of. */
  readonly blocks: BlockGesture | null;
}

export const COMPILED_ALONE: BoardMoves = {
  carrying: null,
  sliding: null,
  blocks: null,
};

/** How a planning game handles input. */
export type GestureInput<P extends Layers, M, B> = Pick<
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

/** How a hint makes a step's move, as the player would. */
export type PlayedStep<P extends Layers, M, B> = (
  s: PositionState<P, B>,
  ui: PositionUi,
  tileSize: number,
  m: PositionMove<M>,
) => readonly PointerAction[];

/** What is selected, and the move a second press makes of it, `null` where it
 * makes none. */
export interface SelectedMove<M> {
  readonly count: number;
  readonly made: M | null;
}

/** A gesture made for one game. */
export interface Gesture<P extends Layers, M, B> {
  readonly moves: BoardMoves;
  readonly shown: ShownGesture;
  input(drawing: Drawing): GestureInput<P, M, B>;
  /** How a hint plays a step; `null` where a step is a press on a target. */
  step(drawing: Drawing): PlayedStep<P, M, B> | null;
  /** The binder a press gives, and the cell a hint presses for a move; `null`
   * where no press gives one. */
  readonly press: {
    readonly binder: string;
    cell(s: PositionState<P, B>, m: M): number;
  } | null;
  /** Whether the second button has a meaning of its own. Where it has none, a
   * finger held still must not become it. */
  readonly secondary: boolean;

  /** The move that takes a piece off the board, and whether a press anywhere on
   * the piece makes it. */
  readonly takes?: { readonly move: string; readonly anywhere: boolean };
  /** The move that puts a point. */
  readonly puts?: PointMove;
  /** Whether the player's drops land on the snap grid. */
  snaps?(ui: PositionUi): boolean;
  /** The move each button chooses, in their row. */
  readonly buttons?: readonly string[];
  /** What the player has selected, `null` where nothing is. */
  selected?(s: PositionState<P, B>, ui: PositionUi): SelectedMove<M> | null;
}

/** The gestures of kind `G`. */
export interface GestureKind<G> {
  readonly moves: (gesture: G) => BoardMoves;
  /** The gesture `gesture` states, made for one game. */
  readonly make: <P extends Layers, M extends NamedMove, B, D extends string>(
    gesture: G,
    game: GestureGame<P, M, B, D>,
  ) => Omit<Gesture<P, M, B>, "moves">;
}

/** A gesture that shows nothing on the board but what its drawing does. */
export const SHOWS_NOTHING: ShownGesture = {
  inset: border,
  sliding: null,
  blocks: null,
  picking: null,
  puts: null,
  axisOf: null,
};

/** Reads binder `name` of `m`, a cell. */
export const cellOf = (m: object, name: string): number =>
  (m as Readonly<Record<string, unknown>>)[name] as number;

/** The one compiled move `m` is, which a hint makes as one `made`. */
export function compiled<M extends NamedMove>(m: PositionMove<M>, made: string): M {
  if (!("move" in m)) throw new Error(`position: a hint makes one ${made}`);
  return m;
}

/** A drag from the cell of a move's binder `from` to that of its `to`. */
export const dragBetween =
  <P extends Layers, M extends NamedMove, B>(
    { middle }: Pick<Drawing, "middle">,
    from: string,
    to: string,
    made: string,
  ): PlayedStep<P, M, B> =>
  (s, _ui, tileSize, m) => {
    const at = (name: string): Point =>
      middle(s, tileSize, cellOf(compiled(m, made), name));
    return [drag(at(from), at(to))];
  };
