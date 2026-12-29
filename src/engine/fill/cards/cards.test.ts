import { describe, expect, it } from "vitest";
import { type RandomState, randomNew, randomUpto } from "../../random/index.ts";
import {
  brokenCards,
  type Card,
  type CardsPlay,
  cardNumber,
  cardsOn,
  catchCard,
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

/** `p` with all that follows filled in, and a card that breaks taken up. */
const fillAll = (dealt: readonly Card[], p: CardsPlay): CardsPlay => {
  for (;;) {
    const cards = cardsOn(dealt, p);
    const [broke] = p.work === null ? brokenCards(cards, p) : [];
    if (broke !== undefined) return catchCard(dealt, p, broke);
    const [i] = forcedCards(cards, p);
    if (i === undefined) return p;
    p = fillIn(dealt, p, i);
  }
};

const pickOf = <T>(rs: RandomState, from: readonly T[]): T =>
  from[randomUpto(rs, from.length)];

/** `p` after a move of any sort that can be made, a guess among them while a card
 * could be filled in, or `null` once every letter is settled and none is broken. */
function randomMove(
  rs: RandomState,
  dealt: readonly Card[],
  p: CardsPlay,
): CardsPlay | null {
  const cards = cardsOn(dealt, p);
  if (p.work !== null) {
    if (mayKeep(p)) return keepCard(dealt, p);
    const by = p.work.map((s) => p.why[letterOf(s)]).filter((i) => i >= 0);
    return traceBack(dealt, p, pickOf(rs, by));
  }
  const [broke] = brokenCards(cards, p);
  if (broke !== undefined) return catchCard(dealt, p, broke);
  const forced = forcedCards(cards, p);
  if (forced.length > 0 && randomUpto(rs, 3) > 0)
    return fillIn(dealt, p, pickOf(rs, forced));
  const open = [...p.held.keys()].filter((x) => p.held[x] === 0);
  if (open.length === 0) return null;
  return suppose(p, stoneOf(pickOf(rs, open), pickOf(rs, [FIRST, SECOND])));
}

describe("a board of cards", () => {
  it("traces a broken card to one that settles the guess", () => {
    let p = fillAll(SMALL, suppose(freshPlay(4), stoneOf(A, FIRST)));
    expect(p.work).not.toBeNull();
    while (!mayKeep(p)) {
      const by = p.trail.findLast((x) => p.work?.some((s) => letterOf(s) === x));
      p = traceBack(SMALL, p, p.why[by as number]);
    }
    p = keepCard(SMALL, p);
    expect(p.made).toEqual(cards("A"));
    p = fillAll(SMALL, p);
    expect(isProved(p)).toBe(true);
    expect(provedValues(p)).toEqual([SECOND, FIRST, FIRST, FIRST]);
  });

  it("counts a board filled in under a guess as proving nothing", () => {
    const p = fillAll(SMALL, suppose(freshPlay(4), stoneOf(A, SECOND)));
    expect(p.held).not.toContain(0);
    expect(p.work).toBeNull();
    expect(isProved(p)).toBe(false);
    expect(provedValues(p)).toEqual([0, 0, 0, 0]);
  });

  it("takes back only the guesses a kept card does not rest on", () => {
    let p = freshPlay(7);
    for (const x of [0, 2, 4]) p = fillAll(JUMP, suppose(p, stoneOf(x, FIRST)));
    while (!mayKeep(p)) {
      const by = p.trail.findLast((x) => p.work?.some((s) => letterOf(s) === x));
      p = traceBack(JUMP, p, p.why[by as number]);
    }
    p = keepCard(JUMP, p);
    expect(p.made).toEqual(cards("BE"));
    expect(p.guesses).toEqual([0]);
    expect(p.held.slice(0, 4)).toEqual([FIRST, FIRST, 0, 0]);
    // One guess of the three broke a card.
    expect(p.used).toBe(1);
  });

  it("takes a guess back as if it was never made, whatever followed", () => {
    const p = suppose(freshPlay(4), stoneOf(A, SECOND));
    expect(dropGuess(p)).toEqual(freshPlay(4));
    expect(dropGuess(fillAll(SMALL, p))).toEqual(freshPlay(4));
  });

  it("leaves a card that breaks for the player to take up", () => {
    let p = suppose(freshPlay(4), stoneOf(A, FIRST));
    while (brokenCards(cardsOn(SMALL, p), p).length === 0)
      p = fillIn(SMALL, p, forcedCards(cardsOn(SMALL, p), p)[0]);
    expect(p.work).toBeNull();
    const [i] = brokenCards(cardsOn(SMALL, p), p);
    expect(() => catchCard(SMALL, p, i === 0 ? 1 : 0)).toThrow(/not broken/);
    expect(catchCard(SMALL, p, i).work).not.toBeNull();
  });

  it("takes back a later guess that had no part in the break", () => {
    let p = suppose(freshPlay(4), stoneOf(A, FIRST));
    p = suppose(p, stoneOf(3, SECOND));
    while (brokenCards(cardsOn(SMALL, p), p).length === 0)
      p = fillIn(SMALL, p, forcedCards(cardsOn(SMALL, p), p)[0]);
    const caught = brokenCards(cardsOn(SMALL, p), p).map((i) => catchCard(SMALL, p, i));
    for (const on of caught)
      expect(on.guesses.length).toBe(
        Math.max(...(on.work ?? []).map((s) => on.level[letterOf(s)])),
      );
  });

  it("charges nothing, and adds no card, for a guess a card already ruled out", () => {
    // Under white c the first card forces white d, and black d is tried.
    const dealt = cards("cD ab");
    let p = suppose(freshPlay(4), stoneOf(2, SECOND));
    p = suppose(p, stoneOf(3, FIRST));
    p = keepCard(dealt, catchCard(dealt, p, 0));
    expect([p.made, p.used, p.guesses]).toEqual([[], 0, [2]]);
    expect(p.held).toEqual([0, 0, SECOND, 0]);
  });

  it("numbers no card that is a letter proved", () => {
    const p = { ...freshPlay(4), made: cards("A bc") };
    expect([4, 5, 6].map((i) => cardNumber(SMALL, p, i))).toEqual([5, 6, 6]);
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
    const pick = <T>(from: readonly T[]): T => pickOf(rs, from);
    let checked = 0;
    let several = 0;
    let early = 0;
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
      for (;;) {
        const next = randomMove(rs, dealt, p);
        if (next === null) break;
        const down = forcedCards(cardsOn(dealt, p), p).length > 0;
        if (down && next.guesses.length > p.guesses.length) early++;
        p = next;
      }
      for (const card of p.made) {
        checked++;
        expect(all.every((v) => holds(v, card))).toBe(true);
      }
      expect(dealt.every((card) => holds(p.held, card))).toBe(true);
    }
    expect(several).toBeGreaterThan(200);
    expect(early).toBeGreaterThan(200);
    expect(checked).toBeGreaterThan(200);
  });
});
