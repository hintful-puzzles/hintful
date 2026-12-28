/**
 * The line that proves a board of cards (`play.cards`), a step at a time from
 * any position: what the hint shows, what Solve plays, and what the deal
 * counts the guesses of.
 *
 * A guess it makes is always against the answer. A board has one answer, so
 * such a guess breaks a card sooner or later and leaves a new card behind,
 * where one that agrees with the answer may fill the board and prove nothing.
 * There are only so many cards, so the line ends. Out of guesses, it combines
 * cards by hand, which proves the board too, in more steps.
 */

import {
  type Card,
  type CardsPlay,
  cardsOn,
  combineCards,
  combined,
  dropGuess,
  FIRST,
  fillIn,
  forcedCards,
  isProved,
  keepCard,
  letterOf,
  liveStones,
  mayKeep,
  openStones,
  SECOND,
  type Stone,
  stoneOf,
  suppose,
  traceBack,
  valueShown,
} from "./cards.ts";

/** What a line is planned on: the dealt cards, their one answer, and how many
 * guesses the board allows. */
export interface CardsBoard {
  readonly dealt: readonly Card[];
  readonly answer: readonly number[];
  readonly limit: number;
}

/** What follows from a guess, as far as one card after another settles it. */
export interface Ahead {
  readonly stone: Stone;
  /** How many letters it settles beside its own, before a card breaks. */
  readonly fills: number;
  readonly breaks: boolean;
  /** Of a guess that breaks no card, whether one more guess would. */
  readonly near: boolean;
}

/** A step of the line, `stone` the one it settles, guesses or cancels. */
export type CardsStep =
  | { readonly does: "fill"; readonly card: number; readonly stone: Stone }
  | { readonly does: "trace"; readonly card: number; readonly stone: Stone }
  | ({ readonly does: "suppose" } & Ahead)
  | {
      readonly does: "combine";
      readonly pair: readonly [number, number];
      /** The letter they show each way. */
      readonly letter: number;
      readonly makes: Card;
    }
  | { readonly does: "keep" }
  | { readonly does: "drop" };

/** Every answer of the cards, up to `most` of them: each letter's value. */
export function answersOf(
  letters: number,
  cards: readonly Card[],
  most: number,
): number[][] {
  const found: number[][] = [];
  const held = Array<number>(letters).fill(0);
  const broken = (c: Card) =>
    c.every((s) => held[letterOf(s)] !== 0 && held[letterOf(s)] !== valueShown(s));
  const go = (x: number): void => {
    if (found.length >= most || cards.some(broken)) return;
    if (x === letters) {
      found.push([...held]);
      return;
    }
    for (const v of [FIRST, SECOND]) {
      held[x] = v;
      go(x + 1);
    }
    held[x] = 0;
  };
  go(0);
  return found;
}

/** Every stone of a letter `p` leaves open. */
const openLetters = (p: CardsPlay): Stone[] =>
  p.held.flatMap((v, x) => (v === 0 ? [stoneOf(x, FIRST), stoneOf(x, SECOND)] : []));

/** `p` with `stone` supposed and all that follows filled in, and how much did. */
function followed(
  dealt: readonly Card[],
  p: CardsPlay,
  stone: Stone,
): { readonly on: CardsPlay; readonly fills: number } {
  let on = suppose(dealt, p, stone);
  let fills = 0;
  while (on.work === null) {
    const [card] = forcedCards(cardsOn(dealt, on), on);
    if (card === undefined) break;
    on = fillIn(dealt, on, card);
    fills++;
  }
  return { on, fills };
}

/** What supposing `stone` on `p` leads to. */
export function ahead(dealt: readonly Card[], p: CardsPlay, stone: Stone): Ahead {
  const { on, fills } = followed(dealt, p, stone);
  const breaks = on.work !== null;
  const near =
    !breaks && openLetters(on).some((s) => followed(dealt, on, s).on.work !== null);
  return { stone, fills, breaks, near };
}

/** How good a guess is to make, the most first: one that breaks a card, the
 * sooner the better, then one that leaves a card one guess from breaking, then
 * the one that settles most. */
const worth = ({ breaks, near, fills }: Ahead): number =>
  breaks ? 3000 - fills : (near ? 1000 : 0) + fills;

/** The best guess against `answer`. */
function guessAgainst(
  dealt: readonly Card[],
  p: CardsPlay,
  answer: readonly number[],
): Ahead {
  const tried = answer.flatMap((v, x) =>
    p.held[x] === 0 ? [ahead(dealt, p, stoneOf(x, v === FIRST ? SECOND : FIRST))] : [],
  );
  return tried.reduce((best, a) => (worth(a) > worth(best) ? a : best));
}

/** The letter cards `a` and `b`, which combine, show each way. */
const disputed = (a: Card, b: Card): number =>
  letterOf(a.find((s) => b.includes(s ^ 1)) as Stone);

/** The shortest new card two cards make, the first such, or `null` where none
 * do. A card that holds already, or that says no more than another, is left
 * out: what it makes says no more either. */
function bestPair(cards: readonly Card[], p: CardsPlay): CardsStep | null {
  const live = cards.map((c) => liveStones(p, c));
  const use = [...cards.keys()].filter(
    (i) =>
      openStones(p, cards[i]) !== null &&
      !live.some((c, j) => {
        const within = c.every((s) => live[i].includes(s));
        return within && (c.length < live[i].length || j < i);
      }),
  );
  let best: (CardsStep & { does: "combine" }) | null = null;
  for (const i of use)
    for (const j of use) {
      if (j <= i) continue;
      const makes = combined(cards, p, [i, j]);
      if (typeof makes === "string") continue;
      if (best === null || makes.length < best.makes.length)
        best = {
          does: "combine",
          pair: [i, j],
          letter: disputed(live[i], live[j]),
          makes,
        };
    }
  return best;
}

/** The next step from `p`, or `null` once the board is proved. */
export function nextStep(
  { dealt, answer, limit }: CardsBoard,
  p: CardsPlay,
): CardsStep | null {
  if (isProved(p)) return null;
  if (p.work !== null) {
    if (mayKeep(p)) return { does: "keep" };
    // The newest letter first, so the card runs back toward the guess.
    const { work } = p;
    const letter = p.trail.findLast((x) => work.some((s) => letterOf(s) === x));
    if (letter === undefined) throw new Error("cards: a card broke on no letter");
    const stone = work.find((s) => letterOf(s) === letter) as Stone;
    return { does: "trace", card: p.why[letter], stone };
  }
  const cards = cardsOn(dealt, p);
  const [card] = forcedCards(cards, p);
  if (card !== undefined) {
    const [stone] = openStones(p, cards[card]) as readonly Stone[];
    return { does: "fill", card, stone };
  }
  if (!p.held.includes(0)) return { does: "drop" };
  if (p.used < limit) return { does: "suppose", ...guessAgainst(dealt, p, answer) };
  return p.guesses.length > 0 ? { does: "drop" } : bestPair(cards, p);
}

/** `p` after `step`. */
export function stepped(
  dealt: readonly Card[],
  p: CardsPlay,
  step: CardsStep,
): CardsPlay {
  switch (step.does) {
    case "fill":
      return fillIn(dealt, p, step.card);
    case "trace":
      return traceBack(dealt, p, step.card);
    case "suppose":
      return suppose(dealt, p, step.stone);
    case "combine":
      return combineCards(dealt, p, step.pair);
    case "keep":
      return keepCard(p);
    case "drop":
      return dropGuess(p);
  }
}

/** The whole line from `p`, and where it ends. */
export function lineFrom(
  board: CardsBoard,
  p: CardsPlay,
): { readonly steps: readonly CardsStep[]; readonly end: CardsPlay } {
  const steps: CardsStep[] = [];
  let end = p;
  for (let s = nextStep(board, end); s !== null; s = nextStep(board, end)) {
    steps.push(s);
    end = stepped(board.dealt, end, s);
  }
  return { steps, end };
}
