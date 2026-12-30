import { describe, expect, it } from "vitest";
import { movesAgainstTarget } from "./move-target.ts";

const said = (count: number, moves: number, proved: boolean): string =>
  movesAgainstTarget({
    count,
    target: { moves, proved },
    called: ["push", "pushes"],
    assisted: false,
  });

describe("the moves a board was finished in", () => {
  it.each([
    [16, 17, false, "16 pushes, 1 under par"],
    [17, 17, false, "17 pushes, right on par"],
    [20, 17, false, "20 pushes, 3 over par"],
    [5, 5, true, "5 pushes, the fewest possible"],
    [7, 5, true, "7 pushes, where the fewest is 5"],
    [1, 1, true, "1 push, the fewest possible"],
  ])("%d against %d, proved %s: %s", (count, moves, proved, words) => {
    expect(said(count, moves, proved)).toBe(words);
  });
});
