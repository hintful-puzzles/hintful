/** The starts of a planning game's deal, registered. */

import type { Layers } from "../solve/position-runtime.ts";
import { type Arrange, arrangeKind } from "./arrange-deal.ts";
import { type Backward, backwardKind } from "./backward-deal.ts";
import type { NamedMove } from "./board.ts";
import { type Cards, cardsKind } from "./cards-deal.ts";
import { type Carve, carveKind } from "./carve.ts";
import { type Graph, graphKind } from "./graph-deal.ts";
import { type Ropes, ropesKind } from "./hooked-ropes/start.ts";
import { type Movers, moversKind } from "./movers-deal.ts";
import { type Lay, layKind } from "./path-deal.ts";
import { type Pile, pileKind } from "./pile-deal.ts";
import { type RandomStart, randomKind } from "./random-deal.ts";
import { type RulesetStarts, rulesetKind } from "./ruleset-deal.ts";
import { type Scramble, scrambleKind } from "./scramble-deal.ts";
import { type Shapes, shapesKind } from "./shapes-deal.ts";
import { type Shuffle, shuffleKind } from "./shuffle-deal.ts";
import { type Split, splitKind } from "./split-deal.ts";
import { type Sprinkle, sprinkleKind } from "./sprinkle.ts";
import type { StartKind } from "./start.ts";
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

/** The keys the kinds are told by. */
export const START_KEYS = Object.keys(STARTS) as readonly (keyof Kinds)[];

/** The key `start` is told by. A compiled start has exactly one, so the
 * registry's order decides nothing. */
export function startKey(start: object): keyof Kinds {
  const keys = START_KEYS.filter((k) => k in start);
  if (keys.length !== 1)
    throw new Error(`position: a start is told by one key, and this by [${keys}]`);
  return keys[0];
}

/** The kind of `start`, to be asked of `start` itself. */
export const startKind = (start: object): StartKind<object> =>
  // The key pairs the record with what it is told, which the union of them
  // does not narrow.
  STARTS[startKey(start)] as unknown as StartKind<object>;
