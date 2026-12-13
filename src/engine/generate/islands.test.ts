import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { growIslands, type IslandsSpec } from "./islands.ts";

const SPEC: IslandsSpec = { share: 30, expansion: 10, most: 2, loops: true };
const [W, H] = [9, 7];

/** Every grid grown of `spec` over `n` seeds. */
const grown = (spec: IslandsSpec, n = 200) =>
  Array.from({ length: n }, (_, seed) =>
    growIslands(W, H, spec, randomNew(`islands-${seed}`)),
  ).filter((g) => g !== null);

/** The squares strictly between the two islands of a join. */
const between = ({ a, b }: { a: number; b: number }): number[] => {
  const step = Math.floor(a / W) === Math.floor(b / W) ? 1 : W;
  return Array.from({ length: (b - a) / step - 1 }, (_, k) => a + (k + 1) * step);
};

describe("islands grown and joined", () => {
  it("puts no two islands side by side, and one along every edge", () => {
    const grids = grown(SPEC);
    expect(grids.length).toBeGreaterThan(20);
    for (const { islands } of grids) {
      const on = new Set(islands);
      for (const c of islands) {
        expect(c % W < W - 1 && on.has(c + 1)).toBe(false);
        expect(on.has(c + W)).toBe(false);
      }
      expect(islands.some((c) => c < W)).toBe(true);
      expect(islands.some((c) => c >= (H - 1) * W)).toBe(true);
      expect(islands.some((c) => c % W === 0)).toBe(true);
      expect(islands.some((c) => c % W === W - 1)).toBe(true);
    }
  });

  it("joins them along straight lines that cross nothing", () => {
    for (const { islands, joins } of grown(SPEC)) {
      const squares = joins.flatMap(between);
      expect(new Set(squares).size).toBe(squares.length);
      expect(squares.filter((c) => islands.includes(c))).toEqual([]);
      for (const j of joins) {
        expect(between(j).length).toBeGreaterThan(0);
        expect([1, 2]).toContain(j.n);
      }
      // Every island is reached.
      const reached = new Set([islands[0]]);
      for (let grew = true; grew; ) {
        grew = false;
        for (const { a, b } of joins)
          if (reached.has(a) !== reached.has(b)) {
            reached.add(a).add(b);
            grew = true;
          }
      }
      expect(reached.size).toBe(islands.length);
    }
  });

  it("closes a loop only where loops are allowed", () => {
    const loops = (spec: IslandsSpec) =>
      grown(spec).filter((g) => g.joins.length >= g.islands.length).length;
    expect(loops({ ...SPEC, expansion: 50 })).toBeGreaterThan(0);
    expect(loops({ ...SPEC, expansion: 50, loops: false })).toBe(0);
  });
});
