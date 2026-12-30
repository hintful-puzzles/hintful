import { describe, expect, it } from "vitest";
import { statusWords } from "./status-line.ts";

const at = { state: 4, ui: null, made: 2, target: null };
const par = { moves: 9, proved: false };
const own = {
  called: ["push", "pushes"] as const,
  count: (s: number) => s,
  of: () => null,
  within: () => null,
};

describe("the status bar's words", () => {
  it("say the moves first, and leave out a part with nothing to say", () => {
    const game = { statusParts: () => ["Gems: 2", "", "Deaths: 1"] };
    expect(statusWords(game, { ...at, target: par })).toBe(
      "Moves: 2 (par 9)   Gems: 2   Deaths: 1",
    );
  });

  it("call a target the least there is only where it is proved", () => {
    expect(statusWords({}, { ...at, target: { ...par, proved: true } })).toBe(
      "Moves: 2 (min 9)",
    );
  });

  it("say no moves without a target, but for a game that counts its own", () => {
    expect(statusWords({}, at)).toBe("");
    expect(statusWords({ moveTarget: own }, at)).toBe("Pushes: 4");
  });
});
