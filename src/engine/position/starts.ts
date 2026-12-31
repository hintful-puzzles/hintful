/** The starts of a planning game's deal, registered. */

import { kindsByOneKey } from "../contract/kinds.ts";
import { type Arrange, arrangeKind } from "./arrange-deal.ts";
import { type Backward, backwardKind } from "./backward-deal.ts";
import type { PositionState } from "./board.ts";
import { type Cards, cardsKind } from "./cards-deal.ts";
import { type Carve, carveKind } from "./carve.ts";
import { type Graph, graphKind } from "./graph-deal.ts";
import { type Ropes, ropesKind } from "./hooked-ropes/start.ts";
import { type Movers, moversKind } from "./movers-deal.ts";
import type { NamedMove } from "./named-move.ts";
import { type Lay, layKind } from "./path-deal.ts";
import { type Pile, pileKind } from "./pile-deal.ts";
import type { Layers, PositionRules } from "./position-runtime.ts";
import { type RandomStart, randomKind } from "./random-deal.ts";
import { type RulesetStarts, rulesetKind } from "./ruleset-deal.ts";
import { type Scramble, scrambleKind } from "./scramble-deal.ts";
import { type Shapes, shapesKind } from "./shapes-deal.ts";
import { type Shuffle, shuffleKind } from "./shuffle-deal.ts";
import { type Split, splitKind } from "./split-deal.ts";
import { type Sprinkle, sprinkleKind } from "./sprinkle.ts";
import type { Dealing, DealingModule, Started, StartKind } from "./start.ts";
import { type Tubes, tubesKind } from "./tubes-deal.ts";
import { type Unplay, unplayKind } from "./unplay.ts";

/** What each kind of start is told, under the key it is told by. */
interface StartKinds<P extends Layers, M, B> {
  readonly move: Scramble;
  readonly times: Shuffle<P, M, B>;
  readonly arrange: Arrange<P, B>;
  readonly carve: Carve;
  readonly lay: Lay<P, B>;
  readonly random: RandomStart;
  readonly backward: Backward;
  readonly tubes: Tubes;
  readonly split: Split;
  readonly movers: Movers;
  readonly tangle: Ropes;
  readonly shaped: Shapes;
  readonly sprinkle: Sprinkle<P, B>;
  readonly unplay: Unplay;
  readonly cards: Cards;
  readonly graph: Graph;
  readonly pile: Pile;
  readonly starts: RulesetStarts;
}

/** How a deal makes the starting position. */
export type DealtStart<P extends Layers, M, B> = StartKinds<P, M, B>[keyof StartKinds<
  P,
  M,
  B
>];

type Kinds = StartKinds<Layers, NamedMove, object>;

const STARTS: { readonly [K in keyof Kinds]: StartKind<Kinds[K]> } = {
  move: scrambleKind,
  times: shuffleKind,
  arrange: arrangeKind,
  carve: carveKind,
  lay: layKind,
  random: randomKind,
  backward: backwardKind,
  tubes: tubesKind,
  split: splitKind,
  movers: moversKind,
  tangle: ropesKind,
  shaped: shapesKind,
  sprinkle: sprinkleKind,
  unplay: unplayKind,
  cards: cardsKind,
  graph: graphKind,
  pile: pileKind,
  starts: rulesetKind,
};

/** The kinds of start, each asked for by the key it is told by. */
export const startKinds = kindsByOneKey<Kinds>(STARTS, "position: a start is told");

/** A module that says how its deal makes the starting position. */
export interface StartingModule<P extends Layers, M, B, D extends string>
  extends DealingModule<P, M, B, D> {
  readonly start: DealtStart<P, M, B>;
}

/** What `module`'s start says of its game, asked of the start's kind. */
export function startOf<P extends Layers, M, B, D extends string>(
  module: StartingModule<P, M, B, D>,
) {
  // A start is written on positions of any layers, so this is where the type of
  // the game's own layers and moves is lost, once for every start.
  const any = module as unknown as StartingModule<Layers, NamedMove, object, string>;
  return startKinds.read(any.start, (key, start) => {
    const kind: StartKind<Kinds[typeof key]> = STARTS[key];
    return {
      module: any,
      deal: (d: Dealing): Started => kind.deal(start, d),
      room: () => kind.room?.(start, any) ?? null,
      tiers: () => kind.tiers?.(start, any) ?? null,
      finish: (
        rulesOf: (s: PositionState<Layers, object>) => PositionRules<Layers, NamedMove>,
      ) => kind.finish?.(start, rulesOf) ?? null,
    };
  });
}

/** What a game asks of its start. */
export type Start = ReturnType<typeof startOf>;
