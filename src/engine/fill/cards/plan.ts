/**
 * The line that proves a board of cards (`play.cards`), a step at a time from
 * any position: what the hint shows, what Solve plays, and what the deal
 * counts the guesses of.
 *
 * Each guess it makes breaks a card, or leaves one more guess to break one, so
 * every guess leaves a new card behind. Where there
 * is none to make, it combines cards by hand, which proves the board too, in
 * more steps. There are only so many cards, so the line ends.
 */

import {
  brokenCards,
  type Card,
  type CardsPlay,
  cardsOn,
  catchCard,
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
  newestTraced,
  openStones,
  provedSince,
  SECOND,
  type Stone,
  stoneOf,
  suppose,
  traceBack,
  usefulCard,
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
  /** The stones that follow, in turn: where a card breaks, those it broke on. */
  readonly follow: readonly Stone[];
  /** The card that settles each of them, by number. */
  readonly by: readonly number[];
  /** The card that then breaks, by number, or `null` where none does. */
  readonly broke: number | null;
  /** Of a guess that breaks no card, the guess on top of it that breaks one
   * soonest, or `null` where none does. */
  readonly near: Stone | null;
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
  | { readonly does: "catch"; readonly card: number }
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

/** `p` with `stone` supposed and all that follows filled in, up to a break. */
function followed(dealt: readonly Card[], p: CardsPlay, stone: Stone): CardsPlay {
  return filledFrom(dealt, suppose(p, stone));
}

const firstBroken = (dealt: readonly Card[], p: CardsPlay): number | null =>
  brokenCards(cardsOn(dealt, p), p)[0] ?? null;

/** `p` with all that follows filled in, up to a break. */
function filledFrom(dealt: readonly Card[], p: CardsPlay): CardsPlay {
  let on = p;
  while (firstBroken(dealt, on) === null) {
    const [card] = forcedCards(cardsOn(dealt, on), on);
    if (card === undefined) break;
    on = fillIn(dealt, on, card);
  }
  return on;
}

/** The guess on `p` that breaks a card with the fewest letters settled first, or
 * `null` where none breaks one. */
function soonestBreak(dealt: readonly Card[], p: CardsPlay): Stone | null {
  let best: Stone | null = null;
  let fewest = Infinity;
  for (const s of openLetters(p)) {
    const on = followed(dealt, p, s);
    if (firstBroken(dealt, on) === null || on.trail.length >= fewest) continue;
    best = s;
    fewest = on.trail.length;
  }
  return best;
}

/** What supposing `stone` on `p` leads to. */
export function ahead(dealt: readonly Card[], p: CardsPlay, stone: Stone): Ahead {
  const on = followed(dealt, p, stone);
  const broke = firstBroken(dealt, on);
  const settled = on.trail.slice(p.trail.length + 1);
  const led = broke === null ? null : ledTo(dealt, on, broke);
  const letters = settled.filter((x) => led?.has(x) ?? true);
  const follow = letters.map((x) => stoneOf(x, on.held[x]));
  const by = letters.map((x) => on.why[x]);
  const near = broke === null ? soonestBreak(dealt, on) : null;
  return { stone, follow, by, broke, near };
}

/** The letters card `broke` broke on, and those they rest on. */
function ledTo(
  dealt: readonly Card[],
  p: CardsPlay,
  broke: number,
): ReadonlySet<number> {
  const cards = cardsOn(dealt, p);
  const led = new Set(cards[broke].map(letterOf));
  for (const x of led)
    if (p.why[x] >= 0) for (const s of cards[p.why[x]]) led.add(letterOf(s));
  return led;
}

/** How good a guess is to make, the most first: one that breaks a card, the
 * sooner the better, then one that leaves a card one guess from breaking, then
 * the one that settles most. */
const worth = ({ broke, near, follow }: Ahead): number =>
  broke !== null ? 3000 - follow.length : (near === null ? 0 : 1000) + follow.length;

/** The best guess where `left` may still break a card, or `null` where none is
 * sure to leave a card behind: any that breaks one, or against `answer`, one
 * that leaves one more to break it. */
function bestGuess(
  { dealt, answer }: CardsBoard,
  p: CardsPlay,
  left: number,
): Ahead | null {
  if (left < 1) return null;
  const tried = openLetters(p)
    .map((s) => ahead(dealt, p, s))
    .filter(
      (a) =>
        a.broke !== null ||
        (a.near !== null && answer[letterOf(a.stone)] !== valueShown(a.stone)),
    );
  if (tried.length === 0) return null;
  return tried.reduce((best, a) => (worth(a) > worth(best) ? a : best));
}

/** The card to fill in from next: where a card is going to break, one it breaks
 * on, so that no step is made for nothing. */
function cardToFill(dealt: readonly Card[], p: CardsPlay): number | null {
  const cards = cardsOn(dealt, p);
  // Where a card that has no more to say is forced, so is one that does.
  const forced = forcedCards(cards, p).filter((i) => usefulCard(cards, p, i));
  if (forced.length < 2) return forced[0] ?? null;
  const on = filledFrom(dealt, p);
  const broke = firstBroken(dealt, on);
  if (broke === null) return forced[0];
  const led = ledTo(dealt, on, broke);
  const settles = (i: number) => letterOf((openStones(p, cards[i]) as Card)[0]);
  return forced.find((i) => led.has(settles(i))) ?? forced[0];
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
export function nextStep(board: CardsBoard, p: CardsPlay): CardsStep | null {
  const { dealt, limit } = board;
  if (isProved(p)) return null;
  if (p.work !== null) {
    if (mayKeep(p)) return { does: "keep" };
    // The newest letter first, so the card runs back toward the guess.
    const letter = newestTraced(p);
    const stone = p.work.find((s) => letterOf(s) === letter) as Stone;
    return { does: "trace", card: p.why[letter], stone };
  }
  const cards = cardsOn(dealt, p);
  const broke = firstBroken(dealt, p);
  if (broke !== null) return { does: "catch", card: broke };
  const card = cardToFill(dealt, p);
  if (card !== null) {
    const [stone] = openStones(p, cards[card]) as readonly Stone[];
    return { does: "fill", card, stone };
  }
  if (!p.held.includes(0)) return { does: "drop" };
  const guess = bestGuess(board, p, limit - p.used);
  if (guess !== null) return { does: "suppose", ...guess };
  return p.guesses.length > 0 ? { does: "drop" } : bestPair(cards, p);
}

/** `p` with the letter filled in that the card made since `was` proves, where one
 * does. */
function proving(dealt: readonly Card[], was: CardsPlay, p: CardsPlay): CardsPlay {
  const proved = provedSince(dealt, was, p);
  return proved === null ? p : fillIn(dealt, p, proved[0]);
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
    case "catch":
      return catchCard(dealt, p, step.card);
    case "trace":
      return traceBack(dealt, p, step.card);
    case "suppose":
      return suppose(p, step.stone);
    case "combine":
      return proving(dealt, p, combineCards(dealt, p, step.pair));
    case "keep":
      return proving(dealt, p, keepCard(dealt, p));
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
