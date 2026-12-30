import { describe, expect, it } from "vitest";
import { dropsLength } from "./drops-line.ts";
import { circleOf } from "./points.ts";

const board = (n: number, joined: readonly (readonly [number, number])[]) => ({
  n,
  w: 6,
  lines: joined.map(([a, b]) => ({ a, b })),
  pts: circleOf(n, 6),
});

describe("a board of points' line", () => {
  it("is one move where one point undoes the crossing", () => {
    // Four points each joined to each: the diagonals cross.
    const all = [
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 2],
      [1, 3],
      [2, 3],
    ] as const;
    expect(dropsLength(board(4, all))).toBe(1);
  });

  it("is two where no point is in both of two crossings apart", () => {
    const apart = [
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
    ] as const;
    expect(dropsLength(board(8, apart))).toBe(2);
  });

  it("leaves points where they are on a board past the beam", () => {
    const wheel = Array.from({ length: 20 }, (_, v) => [v, (v * 7 + 7) % 20] as const);
    const n = dropsLength(board(20, wheel));
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(18);
  });
});
