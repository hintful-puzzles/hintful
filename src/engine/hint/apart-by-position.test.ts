import { describe, expect, it } from "vitest";
import { apartByPosition } from "./apart-by-position.ts";

interface Clue {
  x: number;
  y: number;
  n: number;
}

const names = (clues: readonly Clue[]): string[] => {
  const name = apartByPosition(
    clues,
    (c) => c,
    (c) => String(c.n),
  );
  return clues.map(name);
};

describe("apartByPosition", () => {
  it("leaves a name no other thing shares as it is", () => {
    expect(
      names([
        { x: 0, y: 0, n: 3 },
        { x: 1, y: 0, n: 4 },
      ]),
    ).toEqual(["3", "4"]);
  });

  it("names two of one name by height, and by side where they are level", () => {
    expect(
      names([
        { x: 2, y: 5, n: 7 },
        { x: 0, y: 4, n: 7 },
      ]),
    ).toEqual(["lower 7", "upper 7"]);
    expect(
      names([
        { x: 2, y: 4, n: 7 },
        { x: 0, y: 4, n: 7 },
        { x: 1, y: 1, n: 2 },
      ]),
    ).toEqual(["right 7", "left 7", "2"]);
  });

  const ones = (...at: [number, number][]) =>
    names(at.map(([x, y]) => ({ x, y, n: 1 })));

  it("names three or four from the top where no two are level, else from the left", () => {
    expect(ones([0, 2], [0, 0], [0, 1])).toEqual(["bottom 1", "top 1", "middle 1"]);
    expect(ones([3, 0], [0, 0], [1, 1])).toEqual(["right 1", "left 1", "middle 1"]);
    expect(ones([0, 0], [1, 1], [0, 2], [1, 3])).toEqual([
      "top 1",
      "upper middle 1",
      "lower middle 1",
      "bottom 1",
    ]);
  });

  it("names three or four in two rows and two columns by their corners", () => {
    expect(ones([0, 0], [2, 0], [0, 1])).toEqual([
      "upper left 1",
      "upper right 1",
      "lower left 1",
    ]);
  });

  it("orders five or more", () => {
    expect(ones([0, 0], [0, 1], [0, 2], [0, 3], [0, 4])[1]).toBe(
      "1 second from the top",
    );
  });

  it("counts a thing named twice once", () => {
    expect(
      names([
        { x: 0, y: 0, n: 5 },
        { x: 0, y: 0, n: 5 },
      ]),
    ).toEqual(["5", "5"]);
  });
});
