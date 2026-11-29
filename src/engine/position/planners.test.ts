/**
 * What a planner reads of a compiled description, on the `toggling` fixture:
 * a 2x2 board to make a checkerboard, where a press changes its own square
 * and the one after it.
 */

import { describe, expect, it } from "vitest";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
import { describedSpace } from "../solve/describe-runtime.ts";

const sp = describedSpace(toggling.units, 2, 2);
const dealt: toggling.Dealt = { changes: [[0, 1], [1, 2], [2, 3], [3]] };
const rules = toggling.rules(sp, dealt, []);

const at = (...shade: number[]): toggling.Position => ({
  shade: Int32Array.from(shade),
});
const press = (c: number) => ({ move: "press", c }) as const;

describe("the finished position", () => {
  it("is the one the rules call finished", () => {
    const finished: toggling.Position = toggling.finishedLayers(sp, dealt);
    expect([...finished.shade]).toEqual([0, 1, 1, 0]);
    expect(rules.finished(finished)).toBe(true);
    expect(rules.finished(rules.play(finished, press(0)))).toBe(false);
  });
});

describe("the step a planned move is said as", () => {
  const say = (
    p: toggling.Position,
    c: number,
    facts: toggling.PlannerFacts = { left: 2, only: true },
  ) => toggling.say(p, press(c), facts, sp, dealt);

  it("is the first whose condition holds of the facts", () => {
    // Square 0 is owed its press here too, which a later entry says.
    expect(say(at(1, 0, 1, 0), 0, { left: 1, only: true })).toEqual({
      step: "final",
      said: { ring: [0] },
    });
  });

  it("reads the position it is shown on and the move", () => {
    // Square 0 is wrong, and only a press of it changes it.
    expect(say(at(1, 0, 1, 0), 0)).toEqual({
      step: "due",
      said: { ring: [0], marks: { outline: { cell: [0] }, stripes: { cell: [1] } } },
    });
  });

  it("is the last where none before it holds, with the facts as its terms", () => {
    expect(say(at(0, 1, 1, 0), 0, { left: 3, only: false })).toEqual({
      step: "planned",
      said: {
        ring: [0],
        terms: { left: 3, only: false },
        relation: { kind: "oneOf" },
      },
    });
  });
});
