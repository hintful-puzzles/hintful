import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { adjacentCells, redivide } from "./redivide.ts";

/** Each region's cells, by its id. */
function cellsOf(regions: Int32Array): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const [i, r] of regions.entries()) out.set(r, [...(out.get(r) ?? []), i]);
  return out;
}

/** Whether `cells` are one piece on a `w` by `h` grid. */
function joined(w: number, h: number, cells: number[]): boolean {
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  for (let i = stack.pop(); i !== undefined; i = stack.pop())
    for (const j of adjacentCells({ w, h }, i))
      if (cells.includes(j) && !seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
  return seen.size === cells.length;
}

describe("dividing regions again", () => {
  it("keeps each region's own size, the regions unequal, each in one piece", () => {
    // A 4 by 3 grid: a column of 3 (id 7), then a region of 5 (id 2) and one
    // of 4 (id 9) side by side.
    const p = { w: 4, h: 3 };
    // biome-ignore format: the grid's rows
    const before = Int32Array.from([
      7, 2, 2, 9,
      7, 2, 2, 9,
      7, 2, 9, 9,
    ]);
    const rs = randomNew("redivide");
    let changed = 0;
    for (let tries = 0; tries < 40; tries++) {
      const regions = before.slice();
      if (!redivide(p, regions, [7, 2, 9], rs)) continue;
      const got = cellsOf(regions);
      expect([7, 2, 9].map((id) => got.get(id)?.length)).toEqual([3, 5, 4]);
      for (const cells of got.values()) expect(joined(p.w, p.h, cells)).toBe(true);
      if (regions.some((r, i) => r !== before[i])) changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });
});
