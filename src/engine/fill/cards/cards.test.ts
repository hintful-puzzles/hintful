import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../../random/index.ts";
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
  freshPlay,
  isProved,
  keepCard,
  letterOf,
  mayKeep,
  provedValues,
  SECOND,
  stoneOf,
  suppose,
  traceBack,
  valueShown,
} from "./cards.ts";

/** Cards as text: a capital is the letter's second value. */
const cards = (text: string): Card[] =>
  text
    .split(" ")
    .map((card) =>
      [...card].map((ch) =>
        stoneOf(
          ch.toLowerCase().charCodeAt(0) - 97,
          ch === ch.toLowerCase() ? FIRST : SECOND,
        ),
      ),
    );
const A = 0;
const holds = (values: readonly number[], card: Card) =>
  card.some((s) => values[letterOf(s)] === valueShown(s));

/** Every whole board on which all of `dealt` hold. */
const answers = (letters: number, dealt: readonly Card[]) =>
  Array.from({ length: 2 ** letters }, (_, m) =>
    Array.from({ length: letters }, (_, x) => ((m >> x) & 1 ? SECOND : FIRST)),
  ).filter((v) => dealt.every((c) => holds(v, c)));

/** One answer: a is the second value, and the rest the first. */
const SMALL = cards("ab Ac Bc Cd AD");
/** Two answers' worth of room: a guess on c has no part in what breaks. */
const JUMP = cards("Ab Cd Ef BEg FG");

const fillAll = (dealt: readonly Card[], p: CardsPlay): CardsPlay => {
  while (p.work === null) {
    const [i] = forcedCards(cardsOn(dealt, p), p);
    if (i === undefined) return p;
    p = fillIn(dealt, p, i);
  }
  return p;
};

describe("a board of cards", () => {
  it("traces a broken card to one that settles the guess", () => {
    let p = fillAll(SMALL, suppose(SMALL, freshPlay(4), stoneOf(A, FIRST)));
    expect(p.work).not.toBeNull();
    while (!mayKeep(p)) {
      const by = p.trail.findLast((x) => p.work?.some((s) => letterOf(s) === x));
      p = traceBack(SMALL, p, p.why[by as number]);
    }
    p = keepCard(p);
    expect(p.made).toEqual(cards("A"));
    p = fillAll(SMALL, p);
    expect(isProved(p)).toBe(true);
    expect(provedValues(p)).toEqual([SECOND, FIRST, FIRST, FIRST]);
  });

  it("counts a board filled in under a guess as proving nothing", () => {
    const p = fillAll(SMALL, suppose(SMALL, freshPlay(4), stoneOf(A, SECOND)));
    expect(p.held).not.toContain(0);
    expect(p.work).toBeNull();
    expect(isProved(p)).toBe(false);
    expect(provedValues(p)).toEqual([0, 0, 0, 0]);
  });

  it("takes back only the guesses a kept card does not rest on", () => {
    let p = freshPlay(7);
    for (const x of [0, 2, 4]) p = fillAll(JUMP, suppose(JUMP, p, stoneOf(x, FIRST)));
    while (!mayKeep(p)) {
      const by = p.trail.findLast((x) => p.work?.some((s) => letterOf(s) === x));
      p = traceBack(JUMP, p, p.why[by as number]);
    }
    p = keepCard(p);
    expect(p.made).toEqual(cards("BE"));
    expect(p.guesses).toEqual([0]);
    expect(p.held.slice(0, 4)).toEqual([FIRST, FIRST, 0, 0]);
    // One guess of the three broke a card.
    expect(p.used).toBe(1);
  });

  it("takes a guess back as if it was never made, whatever followed", () => {
    const p = suppose(SMALL, freshPlay(4), stoneOf(A, SECOND));
    expect(dropGuess(p)).toEqual(freshPlay(4));
    expect(dropGuess(fillAll(SMALL, p))).toEqual(freshPlay(4));
  });

  it("combines two cards that disagree about one letter alone", () => {
    const p = freshPlay(4);
    expect(combined(SMALL, p, [0, 2])).toEqual(cards("ac")[0]);
    expect(combined(SMALL, p, [0, 3])).toBe("agree");
    expect(combined(cards("ab AB"), freshPlay(2), [0, 1])).toBe("many");
    expect(combined([...SMALL, ...cards("ac")], p, [0, 2])).toBe("known");
    const twice = combineCards(SMALL, combineCards(SMALL, p, [0, 2]), [1, 5]);
    expect(twice.made).toEqual(cards("ac c"));
  });

  // The claim the game rests on: a made card follows from the dealt ones. The
  // boards have several answers, since one that only held in a single answer
  // would pass on a board that has no other.
  it("makes only cards that hold in every answer of the dealt ones", () => {
    const rs = randomNew("cards");
    const pick = <T>(from: readonly T[]): T => from[randomUpto(rs, from.length)];
    let checked = 0;
    let several = 0;
    for (let round = 0; round < 600; round++) {
      const letters = 6;
      const dealt = Array.from({ length: 16 }, () => {
        const on = new Set<number>();
        while (on.size < 3) on.add(randomUpto(rs, letters));
        return [...on].map((x) => stoneOf(x, pick([FIRST, SECOND])));
      });
      const all = answers(letters, dealt);
      if (all.length < 2) continue;
      several++;
      let p = freshPlay(letters);
      while (p.held.includes(0) || p.work !== null) {
        const forced = forcedCards(cardsOn(dealt, p), p);
        const open = [...p.held.keys()].filter((x) => p.held[x] === 0);
        if (p.work !== null) {
          const by = p.work.map((s) => p.why[letterOf(s)]).filter((i) => i >= 0);
          p = mayKeep(p) ? keepCard(p) : traceBack(dealt, p, pick(by));
        } else if (forced.length > 0) p = fillIn(dealt, p, pick(forced));
        else p = suppose(dealt, p, stoneOf(pick(open), pick([FIRST, SECOND])));
      }
      for (const card of p.made) {
        checked++;
        expect(all.every((v) => holds(v, card))).toBe(true);
      }
      expect(dealt.every((card) => holds(p.held, card))).toBe(true);
    }
    expect(several).toBeGreaterThan(200);
    expect(checked).toBeGreaterThan(200);
  });
});
