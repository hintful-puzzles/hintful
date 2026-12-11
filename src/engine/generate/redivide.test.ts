import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { divvyRectangle } from "./divvy.ts";
import { adjacentCells, redivide, ringless, withoutRings } from "./redivide.ts";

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

/** The joins inside each region beyond a tree's, in all. */
function extraJoins(w: number, h: number, regions: Int32Array): number {
  let joins = 0;
  for (const [i, r] of regions.entries())
    for (const j of adjacentCells({ w, h }, i)) if (j > i && regions[j] === r) joins++;
  return joins - (regions.length - cellsOf(regions).size);
}

describe("a division rid of its rings", () => {
  it("leaves every region of k a tree in one piece, from divisions that had rings", () => {
    // Most drawn 8x8 divisions in eights hold a ring, which the count of
    // ringed draws checks.
    const p = { w: 8, h: 8 };
    const k = 8;
    let ringed = 0;
    for (let s = 0; s < 24; s++) {
      const rs = randomNew(`rings-${s}`);
      const dsf = divvyRectangle(p.w, p.h, k, rs);
      const drawn = Int32Array.from({ length: 64 }, (_, i) => dsf.canonify(i));
      if (!ringless(p, drawn, k)) ringed++;
      const got = withoutRings(p, drawn, k, rs);
      if (got === null) throw new Error(`seed ${s}: rings not got rid of`);
      expect(extraJoins(p.w, p.h, got)).toBe(0);
      expect(ringless(p, got, k)).toBe(true);
      for (const cells of cellsOf(got).values()) {
        expect(cells).toHaveLength(k);
        expect(joined(p.w, p.h, cells)).toBe(true);
      }
    }
    expect(ringed).toBeGreaterThan(12);
  });

  it("reads four squares in a square as a ring, and an L of four as none", () => {
    // biome-ignore format: the grid's rows
    const square = Int32Array.from([
      0, 0, 1, 1,
      0, 0, 1, 1,
    ]);
    // biome-ignore format: the grid's rows
    const ells = Int32Array.from([
      0, 0, 0, 1,
      0, 1, 1, 1,
    ]);
    expect(ringless({ w: 4, h: 2 }, square, 4)).toBe(false);
    expect(ringless({ w: 4, h: 2 }, ells, 4)).toBe(true);
  });
});
