/**
 * "a 8" is the article trap (docs/hints.md § "Name a square by its
 * value"): a sentence that puts "a" before a number reads wrong at 8, 11 and
 * 18. Each sentence that has made it is pinned here at the value that exposed
 * it, beside a value that must keep "a".
 */

import { describe, expect, it } from "vitest";
import { narrateCrossing } from "../../games/crossing/hint.ts";
import type { CrossingFiring } from "../../games/crossing/solver.ts";
import type { CrossingPuzzle } from "../../games/crossing/state.ts";
import { SPOT } from "../../games/dominosa/kinds.ts";
import { STATED as DOMINOSA } from "../../generated/games/dominosa/dominosa.compiled.ts";
import { STATED as KEEN } from "../../generated/games/keen/keen.compiled.ts";
import { CELL } from "../contract/hint-words.ts";
import { indefinite } from "./hint-text.ts";
import { statedParts, statedSentence } from "./stated.ts";

describe("a number after an article gets the article it is pronounced with", () => {
  it("indefinite picks by pronunciation, and capitalizes on request", () => {
    expect(["8", "11", "18", "80", "3", "1", "12"].map((s) => indefinite(s))).toEqual([
      "an",
      "an",
      "an",
      "an",
      "a",
      "a",
      "a",
    ]);
    expect(indefinite("8", true)).toBe("An");
    expect(indefinite("3", true)).toBe("A");
  });

  it("a letter by its name, and a word by its first sound", () => {
    expect(["M", "S", "A", "B", "x"].map((s) => indefinite(s))).toEqual([
      "an",
      "an",
      "an",
      "a",
      "an",
    ]);
    expect(
      ["maroon", "star", "egg", "ghost", "orange"].map((s) => indefinite(s)),
    ).toEqual(["a", "a", "an", "a", "an"]);
  });

  it("Keen's cage line", () => {
    const cage = [{ x: 0, y: 0 }];
    const said = (struck: number[], horizontal: boolean): string =>
      statedParts(KEEN.cageLine.step[0], {
        kind: CELL,
        at: () => cage[0],
        ring: [],
        marks: { stripes: cage },
        terms: { r: 0, L: 0, horizontal, sum: 15 },
        value: String,
        struck,
      }).look?.text ?? "";
    expect(said([8], true)).toContain("places an 8 in its row");
    expect(said([3], false)).toContain("places a 3 in its column");
    expect(said([1, 8], false)).toContain("places a 1 and an 8 in its column");
  });

  it("Crossing's shared digit and single note strike", () => {
    // A one-square board with one run through it: all a sentence reads.
    const puzzle = {
      w: 1,
      h: 1,
      runs: [{ cells: [0], horizontal: true }],
      numbers: [],
    } as unknown as CrossingPuzzle;
    const firing = { run: 0, cell: 0, fitting: [1, 2] };
    const shared = (digit: number) =>
      narrateCrossing(puzzle, {
        ...firing,
        technique: "sharedDigit",
        digit,
      } as CrossingFiring).text;
    expect(shared(8)).toContain("has an 8 in this square");
    expect(shared(3)).toContain("has a 3 in this square");
    const strike = (digits: number[]) =>
      narrateCrossing(puzzle, {
        ...firing,
        technique: "noteStrike",
        digits,
      } as CrossingFiring).text;
    expect(strike([8])).toContain("puts an 8 in this square");
    expect(strike([3])).toContain("puts a 3 in this square");
  });

  it("Dominosa's duplicate dominoes", () => {
    const said = (lo: number, hi: number): string =>
      statedSentence(DOMINOSA.localDuplicate.step[0], {
        kind: CELL,
        ringKind: SPOT,
        at: (c) => ({ x: c, y: 0 }),
        ring: [[0, 1]],
        marks: { outline: [], stripes: [] },
        terms: { lo, hi },
        value: String,
      }).text;
    expect(said(8, 8)).toMatch(/^An 8–8 domino on the ringed spot/);
    expect(said(1, 8)).toMatch(/^A 1–8 domino on the ringed spot/);
  });
});
