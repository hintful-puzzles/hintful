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
import type { Layers } from "../solve/position-runtime.ts";
import {
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { decodePosition, type PositionSegment } from "./desc.ts";

type Size = { readonly w: number; readonly h: number };

/** What a planning game born from its description's compiled module holds. */
export interface BornPosition<P extends Layers, M, D extends string>
  extends PositionModule<P, M, Readonly<Record<string, never>>, D> {
  readonly play: {
    /** The range of the width and of the height. */
    readonly size: { readonly min: number; readonly max?: number };
    readonly boards: readonly Size[];
    readonly default: Size;
    /** Why no move can be a mistake. */
    readonly noMistakes: string;
    readonly id: readonly PositionSegment[];
  };
}

type Dealt = Readonly<Record<string, never>>;

export function positionGame<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(id: string, module: BornPosition<P, M, D>) {
  const { play } = module;
  type State = PositionState<P, Dealt>;
  const { executeMove, status, callouts } = positionPlay(id, module);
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
    newState: ({ w, h }, desc): State => ({
      board: { w, h, dealt: {}, variations: [] },
      // The compiler holds `id` to write each of the position's layers.
      position: descValue(decodePosition(play.id, w * h, desc)) as P,
      count: 0,
    }),
    executeMove,
    status,
    callouts,
    notApplicable: { findMistakes: play.noMistakes },
    statusbarText: (s) => `Moves: ${s.count}`,
  } satisfies Partial<Game<BoardParams, State, PositionMove<M>>>;
}
