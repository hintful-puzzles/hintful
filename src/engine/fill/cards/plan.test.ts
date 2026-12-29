import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../../random/index.ts";
import {
  brokenCards,
  type Card,
  type CardsPlay,
  cardsOn,
  dropGuess,
  FIRST,
  fillIn,
  forcedCards,
  freshPlay,
  isProved,
  letterOf,
  mayKeep,
  provedValues,
  SECOND,
  stoneOf,
  suppose,
  valueShown,
} from "./cards.ts";
import { ahead, answersOf, lineFrom, nextStep, stepped } from "./plan.ts";

const rs = randomNew("cards plan");
const LETTERS = 7;

/** Cards drawn until one answer is left, and that answer. */
function dealt(): { cards: Card[]; answer: number[] } {
  const answer = Array.from({ length: LETTERS }, () =>
    randomUpto(rs, 2) === 0 ? FIRST : SECOND,
  );
  const cards: Card[] = [];
  while (answersOf(LETTERS, cards, 2).length > 1) {
    const on = new Set<number>();
    const size = 2 + randomUpto(rs, 2);
    while (on.size < size) on.add(randomUpto(rs, LETTERS));
    const card = [...on].map((x) =>
      stoneOf(x, randomUpto(rs, 2) === 0 ? FIRST : SECOND),
    );
    if (card.some((s) => answer[letterOf(s)] === valueShown(s))) cards.push(card);
  }
  return { cards, answer };
}

/** A position some way into a player's own game, which guesses at random. */
function wandered(cards: readonly Card[], moves: number): CardsPlay {
  let p = freshPlay(LETTERS);
  for (let k = 0; k < moves && !isProved(p); k++) {
    const forced = forcedCards(cardsOn(cards, p), p);
    const open = [...p.held.keys()].filter((x) => p.held[x] === 0);
    if (p.work !== null || brokenCards(cardsOn(cards, p), p).length > 0) {
      const step = nextStep({ dealt: cards, answer: [], limit: 0 }, p);
      if (step !== null) p = stepped(cards, p, step);
    } else if (forced.length > 0)
      p = fillIn(cards, p, forced[randomUpto(rs, forced.length)]);
    else if (open.length > 0)
      p = suppose(
        p,
        stoneOf(
          open[randomUpto(rs, open.length)],
          randomUpto(rs, 2) === 0 ? FIRST : SECOND,
        ),
      );
    else p = dropGuess(p);
  }
  return p;
}

describe("the line that proves a board of cards", () => {
  it("finds every answer, and stops at the most asked for", () => {
    const [ab, notA] = [[stoneOf(0, FIRST), stoneOf(1, FIRST)], [stoneOf(0, SECOND)]];
    expect(answersOf(2, [ab], 9)).toHaveLength(3);
    expect(answersOf(2, [ab], 2)).toHaveLength(2);
    expect(answersOf(2, [ab, notA], 9)).toEqual([[SECOND, FIRST]]);
  });

  it("proves the answer from the deal and from any position of a player's", () => {
    let guessing = 0;
    let filled = 0;
    let tracing = 0;
    for (let k = 0; k < 500; k++) {
      const { cards, answer } = dealt();
      const from = wandered(cards, k % 25);
      if (from.guesses.length > 0) guessing++;
      if (from.guesses.length > 0 && !from.held.includes(0) && from.work === null)
        filled++;
      if (from.work !== null && !mayKeep(from)) tracing++;
      const { end } = lineFrom({ dealt: cards, answer, limit: 99 }, from);
      expect(isProved(end)).toBe(true);
      expect(provedValues(end)).toEqual(answer);
    }
    expect(guessing).toBeGreaterThan(20);
    expect(filled).toBeGreaterThan(3);
    expect(tracing).toBeGreaterThan(3);
  });

  it("proves the board with no guess left, by combining cards", () => {
    let combining = 0;
    for (let k = 0; k < 60; k++) {
      const { cards, answer } = dealt();
      const from = wandered(cards, k % 25);
      const { steps, end } = lineFrom({ dealt: cards, answer, limit: 0 }, from);
      expect(provedValues(end)).toEqual(answer);
      // Only a guess the player had standing may still break a card.
      expect(end.used).toBeLessThanOrEqual(from.used + from.guesses.length);
      if (steps.some((s) => s.does === "combine")) combining++;
    }
    expect(combining).toBeGreaterThan(20);
  });

  it("counts what a guess settles before a card breaks", () => {
    // a wrong: b by the first card, then the second and third disagree on c.
    const cards = [
      [stoneOf(0, FIRST), stoneOf(1, FIRST)],
      [stoneOf(1, SECOND), stoneOf(2, FIRST)],
      [stoneOf(1, SECOND), stoneOf(2, SECOND)],
    ];
    const p = freshPlay(3);
    expect(ahead(cards, p, stoneOf(0, SECOND))).toMatchObject({
      follow: [stoneOf(1, FIRST), stoneOf(2, FIRST)],
      broke: 2,
    });
    // Nor does a right break one, but then supposing b does.
    expect(ahead(cards, p, stoneOf(0, FIRST))).toMatchObject({
      follow: [],
      broke: null,
      near: stoneOf(1, FIRST),
    });
  });
});
