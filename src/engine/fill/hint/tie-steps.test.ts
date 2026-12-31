/** Where a plan places the ties its steps cite (`tie-steps.ts`). */

import { describe, expect, it } from "vitest";
import type { HintStep } from "../../contract/game.ts";
import { placeTies } from "./tie-steps.ts";

type Step = HintStep<string, unknown>;
const step = (move: string): Step => ({
  rung: "any",
  move,
  explanation: move,
  highlights: {},
});

/** A plan of the steps `a`, `b` and `c`, placing `made`'s ties: each a name,
 * the edge, the ties it cites, the squares it reads and the step count when
 * found. A step's board has square `i` filled from step `i` on. */
function placed(
  made: readonly [string, number, number[], number[], number][],
  cited: readonly number[][],
  held: readonly number[] = [],
): string[] {
  const gridAt = (at: number) => Array.from({ length: 4 }, (_, i) => (i < at ? 1 : 0));
  return placeTies(
    ["a", "b", "c"].map(step),
    made.map(([name, edge, cites, reads, tick]) => ({
      edge,
      step: step(name),
      cites,
      reads,
      grid: gridAt(tick),
      tick,
    })),
    cited.map((cites, at) => ({ at, cites, grid: gridAt(at) })),
    (e) => held.includes(e),
  ).map((s) => `${s.continuesPrevious ? "+" : ""}${s.move}`);
}

describe("a tie a step cites", () => {
  it("goes before the first step that cites it, as one journey with it", () => {
    expect(placed([["t", 7, [], [3], 0]], [[], [7], [7]])).toEqual([
      "a",
      "t",
      "+b",
      "c",
    ]);
  });

  it("is shown only where a step cites it", () => {
    expect(placed([["t", 7, [], [], 0]], [[], [], []])).toEqual(["a", "b", "c"]);
  });

  it("is not asked where the player holds it", () => {
    expect(placed([], [[7], [], []], [7])).toEqual(["a", "b", "c"]);
  });

  it("comes after the ties its own sentence cites", () => {
    const made: [string, number, number[], number[], number][] = [
      ["first", 1, [], [], 0],
      ["second", 2, [1], [], 0],
    ];
    expect(placed(made, [[], [], [2]])).toEqual(["a", "b", "first", "+second", "+c"]);
    // One an earlier step cites is already placed.
    expect(placed(made, [[], [1], [2]])).toEqual(["a", "first", "+b", "second", "+c"]);
  });

  it("stays where it was found once a square it reads is filled", () => {
    // Square 0 is filled by step `a`, before `c` cites the tie.
    expect(placed([["t", 7, [], [0], 0]], [[], [], [7]])).toEqual([
      "t",
      "+a",
      "b",
      "c",
    ]);
  });

  it("takes the ties it cites back with it", () => {
    const made: [string, number, number[], number[], number][] = [
      ["first", 1, [], [], 0],
      ["second", 2, [1], [0], 0],
    ];
    expect(placed(made, [[], [1], [2]])).toEqual(["first", "+second", "+a", "b", "c"]);
  });

  it("is an error where nothing made it and the player lacks it", () => {
    expect(() => placed([], [[7], [], []])).toThrow(/nothing made/);
  });
});
