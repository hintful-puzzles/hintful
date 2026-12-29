/**
 * The rules of a board of cards (`play.cards`): letters that each take one of
 * two values, and cards that each show a few stones, at least one of them
 * right. A letter is settled by a card with one stone left that can be right,
 * or supposed; a card none of whose stones can be right breaks, and is traced
 * back, card by card, to one that holds whatever was supposed.
 *
 * A stone is a letter and a value as one number: the letter doubled, and one
 * more for the second value.
 */

/** The values of a letter, as the answer's domain has them. */
export const FIRST = 1;
export const SECOND = 2;

export type Stone = number;
export type Card = readonly Stone[];

export const stoneOf = (letter: number, value: number): Stone =>
  2 * letter + (value === SECOND ? 1 : 0);
export const letterOf = (s: Stone): number => s >> 1;
export const valueShown = (s: Stone): number => ((s & 1) === 1 ? SECOND : FIRST);

/** What {@link CardsPlay.why} says of a letter no card settled. */
export const SUPPOSED = -1;

/** What play adds to the dealt cards. */
export interface CardsPlay {
  /** The cards made, in the order made: numbered on from the dealt ones. */
  readonly made: readonly Card[];
  /** The value of each letter, 0 for none. */
  readonly held: readonly number[];
  /** How many of the guesses standing each settled letter rests on, the first
   * so many of them: 0 is proved. */
  readonly level: readonly number[];
  /** The card that settled each letter, or {@link SUPPOSED}. */
  readonly why: readonly number[];
  /** The settled letters, in the order they were settled. */
  readonly trail: readonly number[];
  /** The letters supposed and standing. */
  readonly guesses: readonly number[];
  /** How many guesses broke a card. One that stands, or was taken back, has not. */
  readonly used: number;
  /** The card being traced back, once one broke; `null` otherwise. */
  readonly work: Card | null;
  /** The card that broke, by number, while one is traced from it. */
  readonly broke: number | null;
  /** The last card combined into the one traced, the letter it settled, and
   * whether the one traced was still the card that broke. */
  readonly swapped: {
    readonly card: number;
    readonly letter: number;
    readonly first: boolean;
  } | null;
}

export const freshPlay = (letters: number): CardsPlay => ({
  made: [],
  held: Array<number>(letters).fill(0),
  level: Array<number>(letters).fill(0),
  why: Array<number>(letters).fill(SUPPOSED),
  trail: [],
  guesses: [],
  used: 0,
  work: null,
  broke: null,
  swapped: null,
});

/** Every card on the board, the dealt ones first. */
export const cardsOn = (dealt: readonly Card[], p: CardsPlay): readonly Card[] => [
  ...dealt,
  ...p.made,
];

const isOpen = (p: CardsPlay, s: Stone): boolean => p.held[letterOf(s)] === 0;
const isRight = (p: CardsPlay, s: Stone): boolean =>
  p.held[letterOf(s)] === valueShown(s);
const isProvedWrong = (p: CardsPlay, s: Stone): boolean =>
  !isOpen(p, s) && !isRight(p, s) && p.level[letterOf(s)] === 0;

/** The stones of `card` that can still be right, or `null` where one is. */
export const openStones = (p: CardsPlay, card: Card): readonly Stone[] | null =>
  card.some((s) => isRight(p, s)) ? null : card.filter((s) => isOpen(p, s));

/** `card` less the stones proved wrong, which can never help it. */
export const liveStones = (p: CardsPlay, card: Card): Card =>
  card.filter((s) => !isProvedWrong(p, s));

/** The cards with one stone left that can be right, by number. */
export const forcedCards = (cards: readonly Card[], p: CardsPlay): number[] =>
  [...cards.keys()].filter((i) => openStones(p, cards[i])?.length === 1);

/** The cards none of whose stones can be right, by number. */
export const brokenCards = (cards: readonly Card[], p: CardsPlay): number[] =>
  [...cards.keys()].filter((i) => openStones(p, cards[i])?.length === 0);

/** What card `i` is numbered on the board: its place among the cards, a card made
 * of one stone not counted, since it is shown as its letter proved and no card. */
export function cardNumber(dealt: readonly Card[], p: CardsPlay, i: number): number {
  const before = p.made.slice(0, Math.max(0, i - dealt.length));
  return i + 1 - before.filter((card) => card.length === 1).length;
}

/** Whether every letter is settled with no guess standing. */
export const isProved = (p: CardsPlay): boolean =>
  p.guesses.length === 0 && !p.held.includes(0);

/** The values proved, and 0 for a letter open or resting on a guess. */
export const provedValues = (p: CardsPlay): number[] =>
  p.held.map((v, x) => (p.level[x] === 0 ? v : 0));

/** Why a move cannot be made: thrown for a move no input makes. */
function refuse(why: string): never {
  throw new Error(`cards: ${why}`);
}

const settled = (
  p: CardsPlay,
  s: Stone,
  how: { readonly level: number; readonly why: number },
): CardsPlay => {
  const x = letterOf(s);
  return {
    ...p,
    held: p.held.with(x, valueShown(s)),
    level: p.level.with(x, how.level),
    why: p.why.with(x, how.why),
    trail: [...p.trail, x],
  };
};

/** `p` with every letter resting on more than the first `level` guesses open
 * again, and those guesses gone. */
function backTo(p: CardsPlay, level: number): CardsPlay {
  const stays = (x: number) => p.level[x] <= level;
  return {
    ...p,
    held: p.held.map((v, x) => (stays(x) ? v : 0)),
    level: p.level.map((l, x) => (stays(x) ? l : 0)),
    why: p.why.map((w, x) => (stays(x) ? w : SUPPOSED)),
    trail: p.trail.filter(stays),
    guesses: p.guesses.slice(0, level),
  };
}

/** Settles the one stone left on card `i`. A card that breaks is left for the
 * player to find ({@link catchCard}). */
export function fillIn(dealt: readonly Card[], p: CardsPlay, i: number): CardsPlay {
  const cards = cardsOn(dealt, p);
  const open = p.work === null && i in cards ? openStones(p, cards[i]) : null;
  if (open?.length !== 1) refuse(`card ${i} settles nothing`);
  const others = cards[i].filter((s) => s !== open[0]);
  const level = Math.max(0, ...others.map((s) => p.level[letterOf(s)]));
  const after = settled(p, open[0], { level, why: i });
  if (after.guesses.length === 0 && brokenCards(cards, after).length > 0)
    refuse("a card broke with no guess standing");
  return after;
}

/** Takes up the broken card `i` to be traced, and takes back every guess made after
 * the last it rests on: those had no part in it. */
export function catchCard(dealt: readonly Card[], p: CardsPlay, i: number): CardsPlay {
  const cards = cardsOn(dealt, p);
  if (p.work !== null || !brokenCards(cards, p).includes(i))
    refuse(`card ${i} is not broken`);
  const level = Math.max(...cards[i].map((s) => p.level[letterOf(s)]));
  return { ...backTo(p, level), broke: i, work: liveStones(p, cards[i]) };
}

/** Supposes `s`, whatever else could be done first. */
export function suppose(p: CardsPlay, s: Stone): CardsPlay {
  if (p.work !== null || !isOpen(p, s)) refuse(`no guess of ${s} here`);
  const guessed = {
    ...p,
    guesses: [...p.guesses, letterOf(s)],
  };
  return settled(guessed, s, { level: guessed.guesses.length, why: SUPPOSED });
}

/** Takes back the last guess, as if it was never made: a board filled in under
 * one asks for that, so it costs nothing. */
export function dropGuess(p: CardsPlay): CardsPlay {
  if (p.work !== null || p.guesses.length === 0) refuse("no guess to drop");
  return backTo(p, p.guesses.length - 1);
}

/** The stones of the card traced that rest on the last guess. */
const latestStones = (p: CardsPlay): Card =>
  (p.work ?? []).filter((s) => p.level[letterOf(s)] === p.guesses.length);

/** Whether the card traced can be kept: one stone of the last guess is left,
 * so the card settles it once that guess is gone. */
export const mayKeep = (p: CardsPlay): boolean => latestStones(p).length === 1;

/** Whether the card traced is still the one that broke, combined with none. */
export const isAsBroken = (dealt: readonly Card[], p: CardsPlay): boolean =>
  p.work !== null &&
  p.broke !== null &&
  p.work.length === liveStones(p, cardsOn(dealt, p)[p.broke]).length &&
  p.work.every((s) => cardsOn(dealt, p)[p.broke as number].includes(s));

/** The stone of the card traced that card `i` made wrong, or `null`. */
export const tracedBy = (p: CardsPlay, i: number): Stone | null =>
  p.work?.find((s) => p.why[letterOf(s)] === i) ?? null;

/** The letter of the card traced that was settled last under the last guess. One
 * of an earlier guess may be settled later still, and has no need to be traced. */
export function newestTraced(p: CardsPlay): number {
  const x = p.trail.findLast((y) => latestStones(p).some((s) => letterOf(s) === y));
  if (x === undefined) refuse("no card is traced");
  return x;
}

/** Every stone of `a` and `b` but those of letter `x`, each once, in order. */
const joined = (a: Card, b: Card, x: number): Card =>
  [...new Set([...a, ...b])].filter((s) => letterOf(s) !== x).sort((s, t) => s - t);

/** Combines the card traced with card `i`, which settled one of its letters. */
export function traceBack(dealt: readonly Card[], p: CardsPlay, i: number): CardsPlay {
  const stone = tracedBy(p, i);
  if (p.work === null || stone === null) refuse(`card ${i} settled none of these`);
  const both = joined(p.work, cardsOn(dealt, p)[i], letterOf(stone));
  return {
    ...p,
    work: liveStones(p, both),
    swapped: { card: i, letter: letterOf(stone), first: isAsBroken(dealt, p) },
  };
}

/** Combines the card traced with one after another, the newest letter's first,
 * until it can be kept. */
export function traceWhole(dealt: readonly Card[], p: CardsPlay): CardsPlay {
  let on = p;
  while (!mayKeep(on)) on = traceBack(dealt, on, on.why[newestTraced(on)]);
  return { ...on, swapped: null };
}

/** Whether the card traced says no more than one on the board, so that the guess
 * taught nothing: it went against what a card already forced. */
export const isOldNews = (dealt: readonly Card[], p: CardsPlay): boolean =>
  cardsOn(dealt, p).some((c) => liveStones(p, c).every((s) => p.work?.includes(s)));

/** Keeps the card traced, and takes back every guess it does not rest on: one of
 * them broke a card, and the rest are as if never made. One that taught nothing
 * is not used up, and its card is kept only where it is a letter proved. */
export function keepCard(dealt: readonly Card[], p: CardsPlay): CardsPlay {
  if (p.work === null || !mayKeep(p)) refuse("the card is not traced back yet");
  const [last] = latestStones(p);
  const rest = p.work.filter((s) => s !== last).map((s) => p.level[letterOf(s)]);
  const old = isOldNews(dealt, p);
  const made = old && p.work.length > 1 ? p.made : [...p.made, p.work];
  const back = Math.max(0, ...rest);
  return backTo(
    {
      ...p,
      made,
      used: p.used + (old ? 0 : 1),
      work: null,
      broke: null,
      swapped: null,
    },
    back,
  );
}

/** Why two cards make no new one: they disagree about no letter, or about more
 * than one, or a card on the board already says as much. */
export type NoCard = "agree" | "many" | "known";

/** The card that cards `i` and `j` make, less what is proved wrong. */
export function combined(
  cards: readonly Card[],
  p: CardsPlay,
  [i, j]: readonly [number, number],
): Card | NoCard {
  const [a, b] = [cards[i], cards[j]].map((c) => liveStones(p, c));
  const against = a.filter((s) => b.includes(s ^ 1));
  if (against.length !== 1) return against.length === 0 ? "agree" : "many";
  const card = joined(a, b, letterOf(against[0]));
  const known = cards.some((c) => liveStones(p, c).every((s) => card.includes(s)));
  return known ? "known" : card;
}

/** Adds the card that cards `i` and `j` make, with no guess standing. */
export function combineCards(
  dealt: readonly Card[],
  p: CardsPlay,
  pair: readonly [number, number],
): CardsPlay {
  const cards = cardsOn(dealt, p);
  if (p.guesses.length > 0) refuse("a guess is standing");
  if (!pair.every((i) => i in cards)) refuse(`no cards ${pair}`);
  const card = combined(cards, p, pair);
  if (typeof card === "string") refuse(`cards ${pair} make none: ${card}`);
  return { ...p, made: [...p.made, card] };
}

/** Whether card `i` may still say something: no stone of it is proved right, and
 * no shorter card says as much. */
export function usefulCard(cards: readonly Card[], p: CardsPlay, i: number): boolean {
  if (cards[i].some((s) => isRight(p, s) && p.level[letterOf(s)] === 0)) return false;
  return !cards.some(
    (c) => c.length < cards[i].length && c.every((s) => cards[i].includes(s)),
  );
}

/** The card made since `was` and the letter it proves, where it is of one stone. */
export function provedSince(
  dealt: readonly Card[],
  was: CardsPlay,
  p: CardsPlay,
): number[] | null {
  const card = p.made[was.made.length];
  return card?.length === 1
    ? [dealt.length + p.made.length - 1, letterOf(card[0])]
    : null;
}
