import { describe, expect, it } from "vitest";
import { type RandomState, randomNew } from "../../random/index.ts";
import {
  describedSpace,
  type GridSpace,
  tetrominoCells,
  tetrominoShape,
} from "../../solve/describe-runtime.ts";
import {
  growTetrominoRegions,
  layTetrominoes,
  nothingLaid,
  type TetrominoRegions,
} from "./tetromino-regions.ts";

const sp = describedSpace([], 8, 8);

function laid(kept: TetrominoRegions, rs: RandomState): TetrominoRegions {
  for (let i = 0; i < 20; i++) {
    const got = layTetrominoes(sp, kept, rs);
    if (got !== null) return got;
  }
  throw new Error("nothing laid in 20 tries");
}

/** The cells reached from the first of `on` through the others. */
function reached(space: GridSpace, on: readonly number[]): number {
  const seen = new Set([on[0]]);
  for (const c of seen) for (const d of space.adj4[c]) if (on.includes(d)) seen.add(d);
  return seen.size;
}

describe("tetrominoes laid, and a region grown round each", () => {
  it("joins the pieces, with no two by two and no two alike side by side", () => {
    for (let s = 0; s < 12; s++) {
      const { pieces } = laid(nothingLaid(sp), randomNew(`lay-${s}`));
      const owner = new Map(
        pieces.flatMap((p, r) => tetrominoCells(sp, p).map((c) => [c, r] as const)),
      );
      expect(owner.size).toBe(4 * pieces.length);
      expect(pieces.length).toBeGreaterThanOrEqual(8);
      expect(reached(sp, [...owner.keys()])).toBe(owner.size);
      for (const k of sp.cornerCells) expect(k.every((c) => owner.has(c))).toBe(false);
      for (const [c, r] of owner)
        for (const d of sp.adj4[c]) {
          const o = owner.get(d);
          if (o !== undefined && o !== r)
            expect(tetrominoShape(sp, pieces[o])).not.toBe(
              tetrominoShape(sp, pieces[r]),
            );
        }
    }
  });

  it("gives every cell to a region in one piece round its own", () => {
    const rs = randomNew("grow");
    const { pieces, region } = laid(nothingLaid(sp), rs);
    growTetrominoRegions(sp, region, rs);
    expect(new Set(region).size).toBe(pieces.length);
    pieces.forEach((p, r) => {
      const own = sp.cells.filter((c) => region[c] === r);
      expect(tetrominoCells(sp, p).every((c) => own.includes(c))).toBe(true);
      expect(reached(sp, own)).toBe(own.length);
    });
  });

  it("lays the rest of a board again beside the regions kept", () => {
    const rs = randomNew("again");
    const first = laid(nothingLaid(sp), rs);
    growTetrominoRegions(sp, first.region, rs);
    // The regions of the first three pieces, the others' cells given back.
    const kept = {
      pieces: first.pieces.slice(0, 3),
      region: first.region.map((r) => (r < 3 ? r : -1)),
    };
    const { pieces, region } = laid(kept, rs);
    expect(pieces.slice(0, 3)).toEqual(kept.pieces);
    expect(pieces.length).toBeGreaterThan(3);
    for (const c of sp.cells)
      if (kept.region[c] !== -1) expect(region[c]).toBe(kept.region[c]);
  });
});
