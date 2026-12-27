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
      marks: { outline: ["jump"], stripes: ["jump"] },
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
        marks: { outline: { jump: "goods" }, stripes: { jump: "lost" } },
      },
      { step: "plain", ring: "{f}" },
    ],
  },
});

describe("a step's verdict on a move's rivals", () => {
  it("becomes a step a verdict, with the marks and terms its words read", () => {
    const made = withVerdicts(
      game({ of: "jump", these: "{theArrows}", said: ["only", "onlyThese"] }),
    );
    expect(made.steps).toEqual({
      last: { ring: "cell", move: "jump", effect: "that finishes" },
      only: {
        ring: "cell",
        terms: { way: ["left", "right"] },
        look: "every other jump {deadEnd}",
        move: "jump {way}",
      },
      onlyThese: {
        ring: "cell",
        terms: { n: "number", way: ["left", "right"] },
        marks: { outline: ["jump"] },
        look: "only {theArrows} avoid a dead end",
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
        step: "onlyThese",
        when: "verdict = onlyThese and (left > 1)",
        ring: "{f}",
        terms: { n: "kept", way: "way" },
        marks: { outline: { jump: "goods" } },
        relation: "judged",
      },
      { step: "plain", ring: "{f}" },
    ]);
  });

  it("stripes the moves that lose, answered by one way to avoid them", () => {
    const lost = "{stripes jump: the striped jump | the striped jumps}";
    const made = withVerdicts(
      game({ of: "jump over it", lost, said: ["oneOther", "theseLose"] }),
    );
    expect(made.steps).toMatchObject({
      // The one rival there is wears the mark itself.
      oneOther: {
        marks: { stripes: ["jump"] },
        look: "{stripes jump: the only other jump} over it {deadEnd}",
      },
      theseLose: {
        marks: { stripes: ["jump"] },
        look: `${lost} would lead to a dead end`,
        answers: "One way to avoid it",
      },
    });
    const [, one, these] = made.hint.say;
    expect(one).toMatchObject({
      marks: { stripes: { jump: "lost" } },
      relation: "judged",
    });
    // The offered move is one of those that do not, so nothing says "so".
    expect(these).not.toHaveProperty("relation");
  });

  it("names the one rival unmarked where the game marks none", () => {
    const made = withVerdicts(game({ of: "jump", said: ["oneOther"] }));
    expect(made.steps).toMatchObject({
      oneOther: { look: "the only other jump {deadEnd}" },
    });
  });

  it.each([
    ["onlyThese", "these"],
    ["theseLose", "lost"],
  ])("refuses %s of a game that names no `%s`", (said, field) => {
    expect(() => withVerdicts(game({ of: "jump", said: [said] }))).toThrow(
      `says ${said}, and names no \`${field}\``,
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
