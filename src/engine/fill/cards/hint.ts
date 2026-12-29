/**
 * The hint of a board of cards (`play.cards`): the line that proves it
 * (`plan.ts`), a step at a time, in the words of `play.cards.says`. Every step
 * is forced and says why, in the letters and numbers the board shows, but a
 * guess, which says what follows from it and which card it breaks.
 */

import type { HintStep } from "../../contract/game.ts";
import { narratedStep } from "../../contract/game.ts";
import { CELL, joinOr, joinWith, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { type Clauses, statedSentence } from "../../hint/stated.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillGame } from "../game.ts";
import type { FillHint } from "../hint.ts";
import type { FillMove } from "../notes.ts";
import {
  type Card,
  type CardsPlay,
  cardNumber,
  cardsOn,
  catchCard,
  fillIn,
  isAsBroken,
  isOldNews,
  letterOf,
  liveStones,
  newestTraced,
  type Stone,
  stoneOf,
  valueShown,
} from "./cards.ts";
import { letterName, stoneName } from "./names.ts";
import {
  type Ahead,
  type CardsBoard,
  type CardsStep,
  lineFrom,
  stepped,
} from "./plan.ts";
import { answersIn, dealtCards, guessLimit, makingEdit, playOf } from "./state.ts";

/** What a board of cards says in its hint, by the step. */
export interface CardsSays {
  readonly fill: Clauses;
  /** A guess, by whether it is seen to break a card. */
  readonly breaks: Clauses;
  readonly settles: Clauses;
  /** A card a guess left with nothing, found. */
  readonly catch: Clauses;
  readonly trace: Clauses;
  readonly keep: Clauses;
  readonly combine: Clauses;
  /** A board filled in under a guess, and one out of guesses. */
  readonly filled: Clauses;
  readonly spent: Clauses;
}

const RUNGS = [
  "fill",
  "breaks",
  "settles",
  "catch",
  "trace",
  "keep",
  "combine",
  "filled",
  "spent",
] as const satisfies readonly (keyof CardsSays)[];
type Rung = (typeof RUNGS)[number];

/** A card, by its number, and the one being traced, as marks. */
export const CARD: MarkKind<Point> = { name: "card", key: ({ x }) => String(x) };
/** One of a letter's two stones, by its number. */
export const STONE: MarkKind<Point> = { name: "stone", key: ({ x }) => String(x) };
export const TRACED: Point = { x: -1, y: 0 };

const point = (x: number): Point => ({ x, y: 0 });

/** What a step marks and says. A word is a list of one, since a number of its
 * own would be read as a color. */
interface Shown {
  readonly rung: Rung;
  readonly edit: Edit;
  readonly ring: Marked;
  readonly outline: Marked;
  readonly terms: Readonly<Record<string, number | boolean | readonly string[]>>;
}

interface Marked {
  readonly letter?: readonly Point[];
  readonly card?: readonly Point[];
  readonly stone?: readonly Point[];
}

/** A board's own names for what its hint speaks of. */
interface Names {
  readonly dealt: readonly Card[];
  readonly limit: number;
  color(value: number): string;
}

const cardName = (n: Names, p: CardsPlay, i: number): readonly string[] => [
  String(cardNumber(n.dealt, p, i)),
];

/** Stones as words: "black A", "white B or black C". */
const stonesNamed = (n: Names, stones: Card): readonly string[] => [
  joinOr(stones.map((s) => stoneName(s, n.color))),
];

const opposite = (s: Stone): Stone => s ^ 1;

function fillShown(n: Names, p: CardsPlay, card: number, stone: Stone): Shown {
  const x = letterOf(stone);
  const sure = fillIn(n.dealt, p, card).level[x] === 0;
  return {
    rung: "fill",
    edit: { fill: [card, x] },
    ring: { card: [point(card)] },
    outline: {},
    terms: {
      card: cardName(n, p, card),
      stone: stonesNamed(n, [stone]),
      name: [letterName(x)],
      color: valueShown(stone),
      now: !sure,
      many: p.guesses.length > 1,
    },
  };
}

/** A guess, shown by the cards it runs through: those that settle a letter after
 * it, in turn, and the one that then breaks. */
function tryShown(n: Names, p: CardsPlay, ahead: Ahead): Shown {
  const { stone, follow, by, broke, near } = ahead;
  const x = letterOf(stone);
  const through = [...new Set([...by, ...(broke === null ? [] : [broke])])];
  const needs = follow.map(
    (s, k) =>
      `clue ${cardNumber(n.dealt, p, by[k])} ${k === 0 ? "" : "then "}needs ${stoneName(s, n.color)}`,
  );
  const last = follow.at(-1);
  return {
    rung: broke === null ? "settles" : "breaks",
    edit: { suppose: [x, valueShown(stone)] },
    ring: { stone: [point(stone)] },
    outline: { card: through.map(point) },
    terms: {
      stone: stonesNamed(n, [stone]),
      name: [letterName(x)],
      color: valueShown(stone),
      clues: [joinWith(through.map((i) => String(cardNumber(n.dealt, p, i))))],
      several: through.length > 1,
      needs: [joinWith(needs)],
      follow: stonesFollowing(n, follow),
      // One letter follows, and the card that breaks needs it the other way.
      clash: follow.length === 1,
      against: stonesNamed(n, last === undefined ? [] : [opposite(last)]),
      any: follow.length > 0,
      second: stonesNamed(n, near === null ? [] : [near]),
      fills: follow.length,
      alone: p.guesses.length === 0,
      many: p.guesses.length > 1,
      broke: cardName(n, p, broke ?? 0),
    },
  };
}

const stonesFollowing = (n: Names, stones: Card): readonly string[] => [
  joinWith(stones.map((s) => stoneName(s, n.color))),
];

/** What is said of two cards that show a letter each way: `needs`, what is left
 * of the first where that letter is not `held`, and `rest` of the second where
 * it is. */
function eitherWay(n: Names, stone: Stone, [first, second]: readonly [Card, Card]) {
  const x = letterOf(stone);
  const without = (c: Card) => c.filter((s) => letterOf(s) !== x);
  const [needs, rest] = [without(first), without(second)];
  return {
    name: [letterName(x)],
    held: [n.color(valueShown(stone))],
    other: [n.color(valueShown(opposite(stone)))],
    needs: stonesNamed(n, needs),
    rest: stonesNamed(n, rest),
    union: stonesNamed(
      n,
      [...new Set([...needs, ...rest])].sort((s, t) => s - t),
    ),
  };
}

type Does<K extends CardsStep["does"]> = CardsStep & { readonly does: K };

function catchShown(n: Names, p: CardsPlay, { card }: Does<"catch">): Shown {
  const caught = catchCard(n.dealt, p, card);
  const x = caught.guesses.at(-1) as number;
  return {
    rung: "catch",
    edit: { catch: [card, newestTraced(caught)] },
    ring: { card: [point(card)] },
    outline: {},
    terms: {
      card: cardName(n, p, card),
      name: [letterName(x)],
      color: p.held[x],
      many: caught.guesses.length > 1,
    },
  };
}

function traceShown(n: Names, p: CardsPlay, { card, stone }: Does<"trace">): Shown {
  const x = letterOf(stone);
  const reason = liveStones(p, cardsOn(n.dealt, p)[card]);
  return {
    rung: "trace",
    edit: { trace: [card, x] },
    ring: { card: [point(card)] },
    outline: { letter: [point(x)] },
    terms: {
      ...eitherWay(n, opposite(stone), [reason, p.work ?? []]),
      card: cardName(n, p, card),
      broke: cardName(n, p, p.broke ?? 0),
      first: isAsBroken(n.dealt, p),
    },
  };
}

function combineShown(
  n: Names,
  p: CardsPlay,
  { pair, letter }: Does<"combine">,
): Shown {
  const [a, b] = pair.map((i) => liveStones(p, cardsOn(n.dealt, p)[i]));
  const stone = a.find((s) => letterOf(s) === letter) as Stone;
  return {
    rung: "combine",
    edit: makingEdit(n.dealt, p, pair),
    ring: { card: pair.map(point) },
    outline: { letter: [point(letter)] },
    terms: {
      ...eitherWay(n, stone, [a, b]),
      one: cardName(n, p, pair[0]),
      two: cardName(n, p, pair[1]),
    },
  };
}

function dropShown(n: Names, p: CardsPlay): Shown {
  const x = p.guesses.at(-1) as number;
  const stone = stoneOf(x, p.held[x]);
  return {
    rung: p.held.includes(0) ? "spent" : "filled",
    edit: { drop: [] },
    ring: { letter: [point(x)] },
    outline: {},
    terms: {
      stone: stonesNamed(n, [stone]),
      opposite: stonesNamed(n, [opposite(stone)]),
      out: p.used >= n.limit,
    },
  };
}

function shownOf(n: Names, p: CardsPlay, step: CardsStep): Shown {
  switch (step.does) {
    case "fill":
      return fillShown(n, p, step.card, step.stone);
    case "suppose":
      return tryShown(n, p, step);
    case "catch":
      return catchShown(n, p, step);
    case "trace":
      return traceShown(n, p, step);
    case "combine":
      return combineShown(n, p, step);
    case "drop":
      return dropShown(n, p);
    case "keep":
      return {
        rung: "keep",
        edit: makingEdit(n.dealt, p, null),
        ring: { card: [TRACED] },
        outline: {},
        terms: {
          union: stonesNamed(n, p.work ?? []),
          lone: p.work?.length === 1,
          old: isOldNews(n.dealt, p) && p.work?.length !== 1,
        },
      };
  }
}

const same = (a: readonly number[] = [], b: readonly number[] = []): boolean =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Whether `made` is the move `asked`, two cards combined in either order. */
function sameMove(made: Edit, asked: Edit): boolean {
  const key = (Object.keys(asked) as (keyof Edit)[])[0];
  if (made[key] === undefined) return false;
  if (key === "combine") return same(made.combine, asked.combine);
  return JSON.stringify(made[key]) === JSON.stringify(asked[key]);
}

/** Where the numbers that stand for words begin, past every color's. */
const WORDS_FROM = 100;

/** `terms` with each word a number, and what each number says: a reference's
 * own words may hold a value and no other words. */
function spoken(terms: Shown["terms"], names: Names) {
  const words: string[] = [];
  const numbered = Object.fromEntries(
    Object.entries(terms).map(([name, t]) => [
      name,
      typeof t === "object" ? WORDS_FROM + words.push(t[0]) - 1 : t,
    ]),
  );
  const value = (n: number): string =>
    n < WORDS_FROM ? names.color(n) : words[n - WORDS_FROM];
  return { terms: numbered, value };
}

/** `step` of the line from `p`, in the words of `says`. */
function stepShown(
  says: CardsSays,
  names: Names,
  p: CardsPlay,
  step: CardsStep,
): HintStep<FillMove, FillHint, string> {
  const { rung, edit, ring, outline, terms } = shownOf(names, p, step);
  const words = statedSentence(says[rung], {
    kind: CELL,
    kinds: { letter: CELL, card: CARD, stone: STONE },
    at: point,
    ring: [],
    marks: { ring: { ...ring }, outline: { ...outline } },
    ...spoken(terms, names),
  });
  const highlights = { area: [], targets: [], marks: [] };
  return narratedStep({ move: edit, rung, words, highlights });
}

/** What the line of `b` is planned on. A board whose cards leave no one answer
 * does not load. */
function plannedOn(module: FillModule, b: FillBoard): CardsBoard {
  const found = answersIn(module, b);
  if (found.kind !== "one") throw new Error("cards: the board has no one answer");
  return {
    dealt: dealtCards(module, b),
    answer: Array.from(found.solution),
    limit: guessLimit(module, b),
  };
}

export function cardsHint(
  module: FillModule,
  says: CardsSays,
  colorName: (value: number) => string,
): Omit<NonNullable<FillGame["hint"]>, "marks" | "play"> {
  return {
    rungs: RUNGS,
    plan(b) {
      const board = plannedOn(module, b);
      const names = { dealt: board.dealt, limit: board.limit, color: colorName };
      let p = playOf(b);
      const steps = lineFrom(board, p).steps.map((step) => {
        const shown = stepShown(says, names, p, step);
        p = stepped(board.dealt, p, step);
        return shown;
      });
      return { ok: true, steps };
    },
    keepTrack: (made, step) =>
      !("type" in made) && !("type" in step.move) && sameMove(made, step.move)
        ? "completed"
        : "off",
  };
}
