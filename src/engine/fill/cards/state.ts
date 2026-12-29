/** What a board of cards (`play.cards`) keeps: the cards made, the guesses
 * standing and what each letter rests on, which its values are read off
 * (`cards.ts`). */

import { type Answer, answerCache, answerUpToTwo } from "../../solve/answer-search.ts";
import type { FieldClue, FillBoard, FillModule } from "../board.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, boardSlot, type MarkRecord } from "../state.ts";
import {
  brokenCards,
  type Card,
  type CardsPlay,
  cardsOn,
  catchCard,
  combineCards,
  dropGuess,
  fillIn,
  freshPlay,
  keepCard,
  letterOf,
  provedSince,
  provedValues,
  stoneOf,
  suppose,
  traceBack,
  traceWhole,
  usefulCard,
} from "./cards.ts";
import { rowsFor } from "./geometry.ts";
import { answersOf, lineFrom } from "./plan.ts";

/** A move on the cards. An edit has one of these fields and no other, but for
 * `fill` beside `keep` or `combine`, where the card made proves a letter. */
export interface CardsEdit {
  /** Card, letter: the card's last stone settles the letter. */
  readonly fill?: readonly number[];
  /** Letter, value: a guess. */
  readonly suppose?: readonly number[];
  /** Card, letter: the player found the card with no stone left that can be right,
   * and the letter of it settled last. */
  readonly catch?: readonly number[];
  /** Card, letter: the card traced is combined with the one that settled the
   * letter. */
  readonly trace?: readonly number[];
  /** Two cards, combined into a third. */
  readonly combine?: readonly number[];
  /** Present, and empty: the card traced is combined until it can be kept. */
  readonly skip?: readonly number[];
  /** Present, and empty: the card traced is kept. */
  readonly keep?: readonly number[];
  /** Present, and empty: the last guess is taken back. */
  readonly drop?: readonly number[];
  /** Present, and empty: the whole line that proves the board (Solve). */
  readonly prove?: readonly number[];
}

const slot = boardSlot<CardsPlay>("cards");

/** The cards `b` is dealt, each read off its value for every letter, 0 where it
 * shows none. */
export function dealtCards(module: FillModule, b: FillBoard): readonly Card[] {
  const named = module.play?.cards;
  if (named === undefined) throw new Error("play: no board of cards");
  const shown = (b.dealt[named.kind] as FieldClue)[named.stones];
  return (shown as readonly (readonly number[])[]).map((card) =>
    card.flatMap((v, letter) => (v === 0 ? [] : [stoneOf(letter, v)])),
  );
}

/** How many guesses `b` allows. */
export function guessLimit(module: FillModule, b: FillBoard): number {
  const named = module.play?.cards;
  if (named === undefined) throw new Error("play: no board of cards");
  return (b.dealt as Readonly<Record<string, unknown>>)[named.guesses] as number;
}

export const playOf = (b: FillBoard): CardsPlay => slot.of(b);

/** Every card on `b`, the dealt ones first. */
export const cardsOf = (module: FillModule, b: FillBoard): readonly Card[] =>
  cardsOn(dealtCards(module, b), playOf(b));

/** The cards the board shows, by its places in turn: two across as they were
 * dealt and made, and once those are full, each one more in the place of the
 * first that has no more to say, so that no other moves. Past that they are
 * shown in turn, more across. */
export function shownCards(module: FillModule, b: FillBoard): readonly number[] {
  const cards = cardsOf(module, b);
  const p = playOf(b);
  const room = 2 * rowsFor(p.held.length);
  // A card made that is a letter proved is shown as the letter, and is no card.
  const dealt = cards.length - p.made.length;
  const all = [...cards.keys()].filter(
    (i) =>
      i < dealt ||
      cards[i].length > 1 ||
      p.level[letterOf(cards[i][0])] > 0 ||
      p.held[letterOf(cards[i][0])] === 0,
  );
  if (all.length <= room) return all;
  const needed = (i: number) =>
    usefulCard(cards, p, i) || p.why.includes(i) || i === p.broke;
  const places = all.slice(0, room);
  for (const i of all.slice(room)) {
    if (!needed(i)) continue;
    const at = places.findIndex((j) => !needed(j));
    if (at < 0) return all.filter(needed);
    places[at] = i;
  }
  return places;
}

function played(module: FillModule, was: CardsPlay, edit: CardsEdit, b: FillBoard) {
  const dealt = dealtCards(module, b);
  if (edit.catch !== undefined) return catchCard(dealt, was, edit.catch[0]);
  // In the first saves a card that broke was taken up by itself, the first of
  // them where there were several.
  const traces = edit.trace ?? edit.keep ?? edit.skip;
  const p =
    traces !== undefined && was.work === null
      ? catchCard(dealt, was, brokenCards(cardsOn(dealt, was), was)[0])
      : was;
  // A card made is filled in from by the same move where it proves a letter. The
  // move says so: in the first saves it was a move of its own.
  const filling = (on: CardsPlay): CardsPlay =>
    edit.fill === undefined ? on : fillIn(dealt, on, edit.fill[0]);
  if (edit.suppose !== undefined) {
    if (p.used >= guessLimit(module, b)) throw new Error("edit: no guess is left");
    return suppose(p, stoneOf(edit.suppose[0], edit.suppose[1]));
  }
  if (edit.trace !== undefined) return traceBack(dealt, p, edit.trace[0]);
  if (edit.combine !== undefined)
    return filling(combineCards(dealt, p, [edit.combine[0], edit.combine[1]]));
  if (edit.keep !== undefined) return filling(keepCard(dealt, p));
  if (edit.skip !== undefined) return traceWhole(dealt, p);
  if (edit.drop !== undefined) return dropGuess(p);
  if (edit.fill !== undefined) return fillIn(dealt, p, edit.fill[0]);
  if (edit.prove !== undefined) {
    const found = answersIn(module, b);
    if (found.kind !== "one") throw new Error("edit: the cards have no one answer");
    const answer = Array.from(found.solution);
    return lineFrom({ dealt, answer, limit: guessLimit(module, b) }, p).end;
  }
  return p;
}

/** Keyed on a board's clues, which every state of one game shares. */
const answers = answerCache<object, Int16Array>();

/** What the dealt cards leave: one answer, none or several. */
export const answersIn = (module: FillModule, b: FillBoard): Answer<Int16Array> =>
  answers(b.dealt as object, () =>
    answerUpToTwo(answersOf(b.values.length, dealtCards(module, b), 2), (g) =>
      Int16Array.from(g),
    ),
  );

/** A value is never set by hand: a proved one follows from the cards, and a
 * guess is no claim, so neither can be a mistake. */
const value: MarkRecord<"value"> = {
  kind: "value",
  judge: () => [],
  clear: () => ({}),
};

export const cardsState = {
  name: "cards",
  claims: (module) => hasModeKey("cards", module),
  fresh: (_module, _sp, board) => freshPlay(board.values.length),
  asDealt: (p) => freshPlay(p.held.length),
  fields: [
    "fill",
    "suppose",
    "catch",
    "trace",
    "combine",
    "keep",
    "skip",
    "drop",
    "prove",
  ],
  apply: played,
  answers: answersIn,
  fill: () => ({ prove: [] }),
  settle: (_module, _before, after) => ({
    ...after,
    values: Int16Array.from(playOf(after).held),
  }),
  // A letter resting on a guess is still open: the board is won by proof.
  judged: (_module, board) => Int16Array.from(provedValues(playOf(board))),
  // A guess breaks no rule: what it leads to is the player's to find.
  ruled: (_module, board) => Int16Array.from(provedValues(playOf(board))),
  marks: [value],
  noUnits: true,
} satisfies BoardState<CardsPlay>;

/** The edit that keeps the card traced, or makes one of `pair`, and fills in the
 * letter it then proves. */
export function makingEdit(
  dealt: readonly Card[],
  p: CardsPlay,
  pair: readonly [number, number] | null,
): CardsEdit {
  const made = pair === null ? keepCard(dealt, p) : combineCards(dealt, p, pair);
  const proved = provedSince(dealt, p, made);
  return {
    ...(pair === null ? { keep: [] } : { combine: pair }),
    ...(proved === null ? {} : { fill: proved }),
  };
}
