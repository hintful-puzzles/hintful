/**
 * A planning game built from its compiled description: `fillGame`'s
 * counterpart, on the position board (`board.ts`). The compiler writes the
 * module that calls this and registers the game (`describe/sources.ts`,
 * `bornFiles`), which typechecks only once this gives every member the game
 * contract requires.
 */

import { descValue } from "../contract/desc-error.ts";
import type { Game } from "../contract/game.ts";
import { dimensionParamConfig, transposeDimensions } from "../game-id/params.ts";
import { dims, paramsCodec } from "../game-id/params-codec.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import { newCursor } from "../input/pointer.ts";
import { playedByTargetVerbs } from "../input/target-verb.ts";
import type { Layers } from "../solve/position-runtime.ts";
import {
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { decodePosition, type PositionSegment } from "./desc.ts";
import { type PositionGesture, type PositionUi, positionVerbs } from "./input.ts";
import {
  CHANGE_TIME,
  newPositionDrawState,
  type PositionDraw,
  type PositionDrawState,
  PREFERRED_TILE_SIZE,
  positionColors,
  positionSize,
  redrawPosition,
} from "./render.ts";
import { positionText } from "./text.ts";

type Size = { readonly w: number; readonly h: number };

/** What a planning game born from its description's compiled module holds. */
export interface BornPosition<P extends Layers, M, B, D extends string>
  extends PositionModule<P, M, B, D> {
  readonly play: {
    /** The range of the width and of the height. */
    readonly size: { readonly min: number; readonly max?: number };
    readonly boards: readonly Size[];
    readonly default: Size;
    readonly gesture: PositionGesture;
    readonly draw: PositionDraw;
    /** Why no move can be a mistake. */
    readonly noMistakes: string;
    readonly id: readonly PositionSegment[];
  };
}

export function positionGame<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(id: string, module: BornPosition<P, M, B, D>) {
  const { play } = module;
  type State = PositionState<P, B>;
  const { rulesOf, executeMove, status, callouts } = positionPlay(id, module);
  const verbs = positionVerbs<P, M, B, D, PositionDrawState>(play.gesture, rulesOf);
  const sized = ({ w, h }: Size): BoardParams => ({ w, h, diff: 0 });
  const defaultParams = (): BoardParams => sized(play.default);
  const paramConfig = dimensionParamConfig<BoardParams>({
    doc: "Size of the grid in squares.",
    bounds: play.size,
  });
  return {
    id,
    defaultParams,
    menu: { boards: play.boards.map(sized) },
    ...paramsCodec(defaultParams, [dims(paramConfig)]),
    transposeParams: transposeDimensions(),
    paramConfig,
    newState({ w, h }, desc): State {
      // The compiler holds `id` to write each of the position's layers, and
      // all the board deals.
      const start = descValue(decodePosition(play.id, w * h, desc));
      return {
        board: { w, h, dealt: start.dealt as B, variations: [] },
        position: start.position as P,
        count: 0,
      };
    },
    newUi: (): PositionUi => ({ cursor: newCursor() }),
    // A tap is the one gesture, so a held press must not become the other
    // button's.
    ignoresSecondaryButton: true,
    ...playedByTargetVerbs(verbs),
    executeMove,
    status,
    callouts,
    notApplicable: { findMistakes: play.noMistakes },
    statusbarText: (s) => `Moves: ${s.count}`,
    textFormat: (s) => positionText(play.draw, s),
    preferredTileSize: PREFERRED_TILE_SIZE,
    colors: positionColors,
    computeSize: positionSize,
    newDrawState: (s, tileSize) => newPositionDrawState(s.board, tileSize),
    redraw: (dr, ds, frame) => redrawPosition(play.draw, dr, ds, frame),
    animLength: () => CHANGE_TIME,
  } satisfies Partial<
    Game<BoardParams, State, PositionMove<M>, PositionUi, PositionDrawState>
  >;
}
