/** What a board of cards (`play.cards`) keeps: the cards made, the guesses
 * standing and what each letter rests on, which its values are read off
 * (`cards.ts`). */

import { type Answer, answerCache, answerUpToTwo } from "../../solve/answer-search.ts";
import type { FieldClue, FillBoard, FillModule } from "../board.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type BoardState, boardSlot, type MarkRecord } from "../state.ts";
import {
  type Card,
  type CardsPlay,
  cardsOn,
  combineCards,
  dropGuess,
  fillIn,
  freshPlay,
  isRight,
  keepCard,
  letterOf,
  provedValues,
  stoneOf,
  suppose,
  traceBack,
} from "./cards.ts";
import { rowsFor } from "./geometry.ts";
import { answersOf, lineFrom } from "./plan.ts";

/** A move on the cards. An edit has one of these fields and no other. */
export interface CardsEdit {
  /** Card, letter: the card's last stone settles the letter. */
  readonly fill?: readonly number[];
  /** Letter, value: a guess. */
  readonly suppose?: readonly number[];
  /** Card, letter: the card traced is combined with the one that settled the
   * letter. */
  readonly trace?: readonly number[];
  /** Two cards, combined into a third. */
  readonly combine?: readonly number[];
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

/** Whether card `i` may still say something: no stone of it is proved right, and
 * no shorter card says as much. */
export function usefulCard(cards: readonly Card[], p: CardsPlay, i: number): boolean {
  if (cards[i].some((s) => isRight(p, s) && p.level[letterOf(s)] === 0)) return false;
  return !cards.some(
    (c) => c.length < cards[i].length && c.every((s) => cards[i].includes(s)),
  );
}

/** How many cards across are shown before those with no more to say make
 * room. */
const ACROSS = 3;

/** The cards the board shows, by number: all of them, or once they are many,
 * those that may still say something or that a letter rests on. */
export function shownCards(module: FillModule, b: FillBoard): readonly number[] {
  const cards = cardsOf(module, b);
  const p = playOf(b);
  const all = [...cards.keys()];
  if (all.length <= ACROSS * rowsFor(p.held.length)) return all;
  return all.filter((i) => usefulCard(cards, p, i) || p.why.includes(i));
}

function played(module: FillModule, p: CardsPlay, edit: CardsEdit, b: FillBoard) {
  const dealt = dealtCards(module, b);
  if (edit.fill !== undefined) return fillIn(dealt, p, edit.fill[0]);
  if (edit.suppose !== undefined) {
    if (p.used >= guessLimit(module, b)) throw new Error("edit: no guess is left");
    return suppose(dealt, p, stoneOf(edit.suppose[0], edit.suppose[1]));
  }
  if (edit.trace !== undefined) return traceBack(dealt, p, edit.trace[0]);
  if (edit.combine !== undefined)
    return combineCards(dealt, p, [edit.combine[0], edit.combine[1]]);
  if (edit.keep !== undefined) return keepCard(p);
  if (edit.drop !== undefined) return dropGuess(p);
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
  fields: ["fill", "suppose", "trace", "combine", "keep", "drop", "prove"],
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
