/**
 * The deal of a board of cards (`deal.sample`'s `cards`): cards of two or three
 * stones drawn round an answer until it is the only one, each that the rest do
 * without taken out again. A board is kept where the line that proves it
 * (`cards/plan.ts`) takes one guess fewer than the board allows, so the number
 * allowed says how hard the board is and leaves the player one to spare.
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { encodeAnswer } from "../answer.ts";
import type { Clues } from "../board.ts";
import {
  type Card,
  FIRST,
  freshPlay,
  letterOf,
  SECOND,
  stoneOf,
  valueShown,
} from "../cards/cards.ts";
import { lineFrom } from "../cards/plan.ts";
import { encodeDesc } from "../desc.ts";
import type { FillDeal, FillParams } from "../game-id.ts";
import { type DealtFillModule, dealContext } from "./context.ts";

const eitherValue = (rs: RandomState): number =>
  randomUpto(rs, 2) === 0 ? FIRST : SECOND;

/** A card of two or three letters that holds of `answer`, or `null` where the
 * one drawn does not. */
function drawnCard(answer: readonly number[], rs: RandomState): Card | null {
  const size = 2 + randomUpto(rs, 2);
  const letters = [...answer.keys()];
  shuffle(letters, rs);
  const card = letters
    .slice(0, size)
    .sort((a, b) => a - b)
    .map((x) => stoneOf(x, eitherValue(rs)));
  return card.some((s) => answer[letterOf(s)] === valueShown(s)) ? card : null;
}

/** Whether `card` holds where bit `x` of `m` is set for a letter's second
 * value. */
const holdsAt = (card: Card, m: number): boolean =>
  card.some((s) => ((m >> letterOf(s)) & 1) === (s & 1));

/** Cards that leave `answer` alone, none of them without another. */
function cardsRound(answer: readonly number[], rs: RandomState): Card[] {
  const boards = Array.from({ length: 2 ** answer.length }, (_, m) => m);
  let left = boards;
  let cards: Card[] = [];
  const attempt = retryLimit("fill: cards round an answer");
  while (left.length > 1) {
    attempt();
    const card = drawnCard(answer, rs);
    if (card === null) continue;
    const next = left.filter((m) => holdsAt(card, m));
    // One that rules nothing out would only be taken out again.
    if (next.length === left.length) continue;
    left = next;
    cards.push(card);
  }
  shuffle(cards, rs);
  for (const card of [...cards]) {
    const rest = cards.filter((c) => c !== card);
    let answers = 0;
    for (const m of boards)
      if (rest.every((c) => holdsAt(c, m)) && ++answers > 1) break;
    if (answers === 1) cards = rest;
  }
  return cards;
}

export function dealCards(
  module: DealtFillModule,
  deal: FillDeal,
  p: FillParams,
  rs: RandomState,
): { desc: string; aux: string } {
  const named = module.play?.cards;
  if (named === undefined) throw new Error("deal cards: no board of cards");
  const cx = dealContext(module, deal, p, rs);
  const letters = cx.sp.cells.length;
  const limit = cx.sizes[named.guesses];
  const attempt = retryLimit("fill: deal");
  for (;;) {
    attempt();
    const answer = Array.from({ length: letters }, () => eitherValue(rs));
    const dealt = cardsRound(answer, rs);
    const { steps, end } = lineFrom({ dealt, answer, limit }, freshPlay(letters));
    if (end.used !== limit - 1 || steps.some((s) => s.does === "combine")) {
      drawRejected("fill: the cards take more or fewer guesses");
      continue;
    }
    const shown = dealt.map((card) => {
      const values = Array<number>(letters).fill(0);
      for (const s of card) values[letterOf(s)] = valueShown(s);
      return values;
    });
    const clues = {
      ...cx.given,
      [named.kind]: { n: shown.length, [named.stones]: shown },
    } as unknown as Clues;
    return { desc: encodeDesc(module, deal, cx.sp, clues), aux: encodeAnswer(answer) };
  }
}
