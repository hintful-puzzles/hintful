/**
 * What a start is to a planning game's deal: a record in the file that makes
 * it, under the key a description's compiled start is told by, which
 * `starts.ts` lists. The game asks the record for everything that differs
 * between starts, and names none.
 *
 * A record is written on positions of any layers: which layers a game has is
 * its compiled module's to say.
 */

import type { DifficultyContract } from "../contract/difficulty.ts";
import type { BoardParams } from "../game-id/settings/setting.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { PositionModule, PositionState } from "./board.ts";
import type { Finished } from "./finished.ts";
import type { NamedMove } from "./named-move.ts";
import type { DealRoom } from "./params.ts";
import type { PlannerMoves } from "./planners/registry.ts";
import type { PlannerName } from "./planners.ts";
import type { PositionPlay } from "./play.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";

/** What a deal reads of the module it deals for. */
export interface DealingModule<P extends Layers, M, B, D extends string>
  extends PositionModule<P, M, B, D> {
  readonly play: PositionPlay;
  /** The planner whose search a deal asks, where the game has one. */
  readonly planner?: PlannerMoves[PlannerName];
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
}

/** The same of a game of any layers and moves, as a start reads it. */
export type StartModule = DealingModule<Layers, NamedMove, object, string>;

/** `module` as a start reads it: this is where the type of the game's own layers
 * and moves is lost, once for every start. */
export const startModule = <P extends Layers, M, B, D extends string>(
  module: DealingModule<P, M, B, D>,
): StartModule => module as unknown as StartModule;

/** One board being dealt: the module dealing it, and what is dealt so far. */
export interface Dealing {
  readonly module: StartModule;
  readonly p: BoardParams;
  readonly sp: GridSpace;
  /** The board's sizes and relations. */
  readonly dealt: object;
  readonly variations: readonly string[];
  readonly rng: RandomState;
  /** The rules of the board, with `own` in what it deals. */
  rulesWith(own?: object): PositionRules<Layers, NamedMove>;
}

/** A start made. */
export interface Started {
  /** The layers the ID writes: none where it lays the start itself. */
  readonly position: Layers;
  /** What the start gave the board beside what was dealt before it. */
  readonly dealt?: object;
  /** What Solve reads of the deal. */
  readonly aux?: string;
}

/** A board held to a tier. */
export interface TieredBoard {
  readonly position: Layers;
  readonly sp: GridSpace;
  readonly dealt: object;
  readonly rules: PositionRules<Layers, NamedMove>;
}

/** How a board does at the tier `cap`. */
type AtTier = ReturnType<DifficultyContract<BoardParams>["solveAtCap"]>;

/** A kind of start: every field is required, so a new kind says of each that
 * it has none. */
export interface StartKind<S> {
  deal(start: S, d: Dealing): Started;
  /** The room the deal needs, which the params refuse a board short of;
   * `null` where every board the params allow has it. */
  readonly room: ((start: S, module: StartModule) => DealRoom | null) | null;
  /** How a board is held to the tiers the deal aims at; `null` where it aims
   * at none. */
  readonly tiers:
    | ((
        start: S,
        module: StartModule,
      ) => ((b: TieredBoard, cap: number) => AtTier) | null)
    | null;
  /** The finished board, where the deal and not the description makes it. */
  readonly finish:
    | ((
        start: S,
        rulesOf: (s: PositionState<Layers, object>) => PositionRules<Layers, NamedMove>,
      ) => Finished<PositionState<Layers, object>> | null)
    | null;
}

/** The finished board `d`'s description states. The compiler holds the moves
 * of a game whose start is made from it to assign every layer, so its layers
 * are a whole position. */
export function finishedOf({ module, sp, dealt, variations }: Dealing): Layers {
  const finished = module.finishedLayers?.(sp, dealt, variations);
  if (finished === undefined)
    throw new Error("position: a start made from the finished board, and none stated");
  return finished;
}

/** The least and most value of `layer`, which a start needs `how` it is
 * dealt. */
export function boundsOf(
  { module, sp, dealt }: Dealing,
  layer: string,
  how: string,
): readonly [number, number] {
  const bounds = module.valueBounds?.(sp, dealt)[layer];
  if (bounds === undefined) throw new Error(`position: ${layer} ${how}, and no bounds`);
  return bounds;
}
