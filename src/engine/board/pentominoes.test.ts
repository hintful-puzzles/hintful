import { describe, expect, it } from "vitest";
import { PENTOMINO_LETTERS, PENTOMINO_LYINGS, pentominoOf } from "./pentominoes.ts";

describe("the pentominoes", () => {
  it("lie the ways each is known to, 63 in all", () => {
    const ways = [...PENTOMINO_LETTERS].map(
      (_, shape) => PENTOMINO_LYINGS.filter((l) => l.shape === shape).length,
    );
    // F I L N P T U V W X Y Z.
    expect(ways).toEqual([8, 2, 8, 8, 8, 4, 4, 4, 4, 1, 8, 4]);
  });

  it("are told by five squares wherever they lie, and nothing else is one", () => {
    const w = 9;
    for (const { shape, cells } of PENTOMINO_LYINGS)
      for (const at of [0, 2 * w + 3]) {
        const own = cells.map(([x, y]) => at + y * w + x);
        expect(pentominoOf(w, own)).toBe(shape);
        expect(pentominoOf(w, own.slice(1))).toBe(-1);
      }
    // Five squares not joined, five that run off a row's end onto the next,
    // and six.
    expect(pentominoOf(w, [0, 1, 2, 3, 5])).toBe(-1);
    expect(pentominoOf(w, [6, 7, 8, 9, 10])).toBe(-1);
    expect(pentominoOf(w, [0, 1, 2, 3, 4, 5])).toBe(-1);
  });
});
