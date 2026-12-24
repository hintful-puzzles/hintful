import { describe, expect, it } from "vitest";
import { turn } from "../board/plane.ts";
import { randomNew } from "../random/index.ts";
import { type BandLine, dealBands, hull, pegAt, tooNarrow } from "./bands.ts";

const line = (a: number, b: number): BandLine => ({ a, b });

describe("hull", () => {
  it("keeps the corners, and drops points inside and along a side", () => {
    const corners = hull([0, 1, 2, 4, 6, 8].map((i) => pegAt(3, i)));
    expect(corners.map((p) => p.y * 3 + p.x).sort()).toEqual([0, 2, 6, 8]);
  });
});

describe("tooNarrow", () => {
  // On five pegs by five: 1 is one along, 5 is one down.
  it("refuses two lines that leave a peg almost together", () => {
    expect(tooNarrow(5, line(0, 8), line(0, 13))).toBe(false);
    expect(tooNarrow(5, line(0, 9), line(0, 1))).toBe(true);
  });

  it("allows two lines that go on into each other at a peg", () => {
    expect(tooNarrow(5, line(0, 1), line(1, 2))).toBe(false);
  });

  it("allows lines side by side that never meet", () => {
    expect(tooNarrow(5, line(0, 1), line(5, 6))).toBe(false);
  });
});

describe("dealBands", () => {
  it("lays tight bands that share no line and make no narrow angle", () => {
    let dealt = 0;
    for (let seed = 0; seed < 60; seed++) {
      const bands = dealBands(
        { w: 5, h: 5, count: 6, tries: 60 },
        randomNew(`bands ${seed}`),
      );
      if (bands === null) continue;
      dealt++;
      const all = bands.flat();
      expect(new Set(all.map(({ a, b }) => `${a},${b}`)).size).toBe(all.length);
      for (const [i, s] of all.entries())
        for (const t of all.slice(i + 1)) expect(tooNarrow(5, s, t)).toBe(false);
      for (const band of bands) {
        // Every line has the whole band on one side of it: it is convex.
        const pegs = band.flatMap(({ a, b }) => [a, b]);
        expect(new Set(pegs).size).toBe(band.length);
        for (const { a, b } of band) {
          const sides = pegs
            .filter((p) => p !== a && p !== b)
            .map((p) => Math.sign(turn(pegAt(5, a), pegAt(5, b), pegAt(5, p))));
          expect(new Set(sides).size).toBe(1);
          expect(sides[0]).not.toBe(0);
        }
      }
    }
    expect(dealt).toBeGreaterThan(50);
  });
});
