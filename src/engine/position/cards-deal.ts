/** A planning game's start of numbers dealt as cards onto a list board, from
 * decks in order, and the size it aims at, read off what the planner `folds`
 * makes of them. */

import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { BoardParams, SettingDeal } from "../game-id/settings/setting.ts";
import { settingOf } from "../game-id/settings/settings.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { folder } from "./planners/folds.ts";
import type { StartKind, StartModule } from "./start.ts";

/** A deck: `count` cards, a number setting's id, or the places the other
 * decks leave where it is `null`, drawn without replacement from `values`,
 * each held `copies` times. */
export interface Deck {
  readonly values: readonly number[];
  readonly copies: number;
  readonly count: string | null;
}

/** The size `size` a deal aims at: a value from the least to the most of
 * `within` that the cards make in exactly `fewest[tier]` moves. */
export interface Aim {
  readonly size: string;
  readonly within: readonly [number, number];
  readonly fewest: readonly number[];
}

/** The start a deal of cards makes: layer `cards` filled from `decks` in
 * their order, held exactly where it is `open`, every layer of `zero` 0, held
 * exactly where it is `open`, and the size `aim` names, where it names one. */
export interface Cards {
  readonly cards: string;
  readonly open: boolean;
  readonly decks: readonly Deck[];
  readonly zero: readonly { readonly layer: string; readonly open: boolean }[];
  readonly aim: Aim | null;
}

/** The cards `start` deals onto a board of `size` places: each deck's in
 * turn. The compiler holds the decks to fill every board the settings
 * allow, so a count past them is a defect. */
function dealtCards(
  start: Cards,
  settings: SettingDeal,
  p: BoardParams,
  size: number,
  rng: RandomState,
): Int32Array {
  const counted = start.decks.map((d) =>
    d.count === null ? 0 : settingOf(settings, p, d.count),
  );
  const rest = size - counted.reduce((sum, n) => sum + n, 0);
  const out: number[] = [];
  start.decks.forEach((deck, i) => {
    const want = deck.count === null ? rest : counted[i];
    const pile = deck.values.flatMap((v) => Array<number>(deck.copies).fill(v));
    if (want < 0 || want > pile.length)
      throw new Error(`position: ${want} cards from a deck of ${pile.length}`);
    shuffle(pile, rng);
    out.push(...pile.slice(0, want));
  });
  if (out.length !== size)
    throw new Error(`position: ${out.length} cards dealt onto ${size} places`);
  return Int32Array.from(out);
}

/** The position `start` deals: its cards, and every other layer 0. */
export function cardsPosition<P extends Layers>(start: Cards, cards: Int32Array): P {
  const size = cards.length;
  const p: Record<string, Int32Array | Float64Array> = {
    [start.cards]: start.open ? Float64Array.from(cards) : cards,
  };
  for (const { layer, open } of start.zero)
    p[layer] = open ? new Float64Array(size) : new Int32Array(size);
  return p as P;
}

/**
 * Cards `deal` makes and the size `aim` sets of them: one of the values in
 * its range that `made` says the cards make in exactly the tier's count,
 * picked at random from them sorted, so the pick rests on the random state
 * and not on the order a search found them in. Cards that make none are
 * dealt again.
 */
function aimedCards(
  aim: Aim,
  tier: number,
  deal: () => Int32Array,
  made: (cards: Int32Array) => ReadonlyMap<number, number>,
  rng: RandomState,
): { readonly cards: Int32Array; readonly size: number } {
  const fewest = aim.fewest[tier];
  if (fewest === undefined) throw new Error(`position: no count for tier ${tier}`);
  const [least, most] = aim.within;
  const attempt = retryLimit("position: cards that make a value in the tier's count");
  for (;;) {
    attempt();
    const cards = deal();
    const sizes: number[] = [];
    for (const [value, moves] of made(cards))
      if (moves === fewest && value >= least && value <= most) sizes.push(value);
    if (sizes.length === 0) continue;
    sizes.sort((x, y) => x - y);
    return { cards, size: sizes[randomUpto(rng, sizes.length)] };
  }
}

/** The planner `folds`, which says what the cards make. */
function foldsOf({ planner }: StartModule) {
  if (planner === undefined || !("folds" in planner))
    throw new Error("position: cards dealt to aim at a size, and no planner folds");
  return planner;
}

export const cardsKind: StartKind<Cards> = {
  deal(start, { module, p, rng, rulesWith }) {
    const deal = () => dealtCards(start, module.play, p, p.w * p.h, rng);
    const { aim } = start;
    if (aim === null) return { position: cardsPosition(start, deal()) };
    const planner = foldsOf(module);
    // While the size is found, it is none.
    const rules = rulesWith({ [aim.size]: 0 });
    const made = (cards: Int32Array) =>
      folder(planner, cardsPosition(start, cards), rules, 0).values();
    const { cards, size } = aimedCards(aim, p.diff, deal, made, rng);
    return { position: cardsPosition(start, cards), dealt: { [aim.size]: size } };
  },
  room: null,
  /** A board is of a tier where its size is made within the tier's moves. */
  tiers({ aim }, module) {
    if (aim === null) return null;
    const planner = foldsOf(module);
    return ({ position, rules, sp, dealt }, cap) => {
      const goal = planner.goal(sp, dealt as never);
      const fewest = folder(planner, position, rules, goal).fewest();
      const most = aim.fewest[cap];
      if (most === undefined) throw new Error(`position: no tier ${cap}`);
      if (fewest === null) return "impossible";
      return fewest <= most ? "solved" : "unsolved";
    };
  },
  finish: null,
};
