/**
 * The hint of a board of cards (`play.cards`): the line that proves it
 * (`plan.ts`), a step at a time, in the words of `play.cards.says`. Every step
 * is forced and says why but a guess, which only counts what it settles.
 */

import type { HintStep } from "../../contract/game.ts";
import { narratedStep } from "../../contract/game.ts";
import { CELL, type MarkKind } from "../../contract/hint-words.ts";
import type { Point } from "../../contract/types.ts";
import { type Clauses, statedSentence } from "../../hint/stated.ts";
import type { FillBoard, FillModule } from "../board.ts";
import type { Edit } from "../edit.ts";
import type { FillGame } from "../game.ts";
import type { FillHint } from "../hint.ts";
import type { FillMove } from "../notes.ts";
import { type CardsPlay, letterOf, valueShown } from "./cards.ts";
import { type CardsBoard, type CardsStep, lineFrom, stepped } from "./plan.ts";
import { answersIn, dealtCards, guessLimit, playOf } from "./state.ts";

/** What a board of cards says in its hint, by the step. */
export interface CardsSays {
  readonly fill: Clauses;
  /** A guess, by whether it is seen to break a card. */
  readonly breaks: Clauses;
  readonly settles: Clauses;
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
  "trace",
  "keep",
  "combine",
  "filled",
  "spent",
] as const satisfies readonly (keyof CardsSays)[];
type Rung = (typeof RUNGS)[number];

/** A card, by its number, and the one being traced, as marks. */
export const CARD: MarkKind<Point> = { name: "card", key: ({ x }) => String(x) };
export const TRACED: Point = { x: -1, y: 0 };

const point = (x: number): Point => ({ x, y: 0 });

/** What a step marks and counts. */
interface Shown {
  readonly rung: Rung;
  readonly edit: Edit;
  readonly ring: {
    readonly letter?: readonly Point[];
    readonly card?: readonly Point[];
  };
  readonly outline: {
    readonly card?: readonly Point[];
    readonly letter?: readonly Point[];
  };
  readonly terms: Readonly<Record<string, number | boolean>>;
}

const NOTHING = { ring: {}, outline: {}, terms: {} };

/** A step that settles a letter, or supposes one. */
function letterShown(step: CardsStep & { readonly does: "fill" | "suppose" }): Shown {
  const x = letterOf(step.stone);
  const color = valueShown(step.stone);
  const ring = { letter: [point(x)] };
  if (step.does === "fill")
    return {
      rung: "fill",
      edit: { fill: [step.card, x] },
      ring,
      outline: { card: [point(step.card)] },
      terms: { color },
    };
  return {
    rung: step.breaks ? "breaks" : "settles",
    edit: { suppose: [x, color] },
    ring,
    outline: {},
    terms: { color, fills: step.fills, any: step.fills > 0, near: step.near },
  };
}

function shownOf(p: CardsPlay, step: CardsStep): Shown {
  switch (step.does) {
    case "fill":
    case "suppose":
      return letterShown(step);
    case "trace": {
      const x = letterOf(step.stone);
      return {
        ...NOTHING,
        rung: "trace",
        edit: { trace: [step.card, x] },
        ring: { card: [point(step.card)] },
        outline: { letter: [point(x)] },
      };
    }
    case "keep":
      return { ...NOTHING, rung: "keep", edit: { keep: [] }, ring: { card: [TRACED] } };
    case "combine":
      return {
        ...NOTHING,
        rung: "combine",
        edit: { combine: step.pair },
        ring: { card: step.pair.map(point) },
        outline: { letter: [point(step.letter)] },
      };
    case "drop":
      return {
        ...NOTHING,
        rung: p.held.includes(0) ? "spent" : "filled",
        edit: { drop: [] },
        ring: { letter: [point(p.guesses.at(-1) as number)] },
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

/** `step` of the line from `p`, in the words of `says`. */
function stepShown(
  says: CardsSays,
  colorName: (value: number) => string,
  p: CardsPlay,
  step: CardsStep,
): HintStep<FillMove, FillHint, string> {
  const { rung, edit, ring, outline, terms } = shownOf(p, step);
  const words = statedSentence(
    says[rung],
    {
      kind: CELL,
      kinds: { letter: CELL, card: CARD },
      at: point,
      ring: [],
      marks: { ring: { ...ring }, outline: { ...outline } },
      terms,
      value: colorName,
    },
    null,
    // A guess is one of several, and not forced.
    step.does === "suppose" ? { kind: "oneOf" } : null,
  );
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
      let p = playOf(b);
      const steps = lineFrom(board, p).steps.map((step) => {
        const shown = stepShown(says, colorName, p, step);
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
