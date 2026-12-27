import { describe, expect, it } from "vitest";
import { withVerdicts } from "./rival-verdicts.ts";

/** A planning game whose one step says what `verdict` gives. */
const game = (verdict: object, over: object = {}) => ({
  produces: "position",
  phrases: { theArrows: "{outline jump: the {n} jumps with arrows}" },
  steps: {
    last: { ring: "cell", move: "jump", effect: "that finishes" },
    rivals: {
      ring: "cell",
      terms: { n: "number", way: ["left", "right"] },
      marks: { outline: ["jump"] },
      verdict,
      move: "jump {way}",
    },
    ...over,
  },
  hint: {
    say: [
      { step: "last", when: "left = 0", ring: "{f}" },
      {
        step: "rivals",
        when: "left > 1",
        ring: "{f}",
        terms: { n: "kept", way: "way" },
        marks: { outline: { jump: "goods" } },
      },
      { step: "plain", ring: "{f}" },
    ],
  },
});

describe("a step's verdict on a move's rivals", () => {
  it("becomes a step a verdict, with the marks and terms its words read", () => {
    const made = withVerdicts(
      game({ of: "jump", these: "{theArrows}", said: ["only", "alsoThese"] }),
    );
    expect(made.steps).toEqual({
      last: { ring: "cell", move: "jump", effect: "that finishes" },
      only: {
        ring: "cell",
        terms: { way: ["left", "right"] },
        look: "every other jump {deadEnd}",
        move: "jump {way}",
      },
      alsoThese: {
        ring: "cell",
        terms: { n: "number", way: ["left", "right"] },
        marks: { outline: ["jump"] },
        look: "{theArrows} avoid a dead end; some others do not",
        move: "jump {way}",
      },
    });
    expect(made.hint.say).toEqual([
      { step: "last", when: "left = 0", ring: "{f}" },
      {
        step: "only",
        when: "verdict = only and (left > 1)",
        ring: "{f}",
        terms: { way: "way" },
        relation: "judged",
      },
      {
        step: "alsoThese",
        when: "verdict = alsoThese and (left > 1)",
        ring: "{f}",
        terms: { n: "kept", way: "way" },
        marks: { outline: { jump: "goods" } },
        relation: "judged",
      },
      { step: "plain", ring: "{f}" },
    ]);
  });

  it("refuses one that names no move as good where it says some are", () => {
    expect(() => withVerdicts(game({ of: "jump", said: ["onlyThese"] }))).toThrow(
      "says onlyThese, and names no `these`",
    );
  });

  it("refuses a step of the name one of its verdicts takes", () => {
    const only = { ring: "cell", move: "jump" };
    expect(() => withVerdicts(game({ of: "jump", said: ["only"] }, { only }))).toThrow(
      "two steps are named only",
    );
  });

  it.each([
    "every other jump leads to a dead end",
    "only this jump can still finish",
    "the board can never be cleared",
  ])("refuses a planning game that says it itself: %s", (look) => {
    const own = game(
      { of: "jump", said: ["only"] },
      { own: { ring: "cell", look, move: "jump" } },
    );
    expect(() => withVerdicts(own)).toThrow(/words a verdict on a move itself/);
    // A board that is filled in has dead ends of another kind.
    expect(withVerdicts({ ...own, produces: "fill" })).toMatchObject({
      steps: { own: { look } },
    });
  });
});
