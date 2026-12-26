import { describe, expect, it } from "vitest";
import { polyominoOf } from "./polyominoes.ts";
import { TETROMINOES } from "./tetrominoes.ts";

describe("the tetrominoes", () => {
  it("lie the ways each is known to, 19 in all", () => {
    const ways = [...TETROMINOES.letters].map(
      (_, shape) => TETROMINOES.lyings.filter((l) => l.shape === shape).length,
    );
    // I L O S T.
    expect(ways).toEqual([2, 8, 1, 4, 4]);
  });

  it("are told by four squares, and nothing else is one", () => {
    const of = (cells: number[]) =>
      TETROMINOES.letters[polyominoOf(TETROMINOES, 6, cells)];
    expect(of([7, 13, 19, 25])).toBe("I");
    expect(of([7, 8, 14, 20])).toBe("L");
    expect(of([7, 8, 12, 13])).toBe("S");
    expect(of([7, 8, 9, 14])).toBe("T");
    // Four in two pieces, four that run off a row's end, and five.
    for (const none of [
      [0, 1, 2, 9],
      [4, 5, 6, 7],
      [0, 1, 2, 3, 4],
    ])
      expect(polyominoOf(TETROMINOES, 6, none)).toBe(-1);
  });
});
