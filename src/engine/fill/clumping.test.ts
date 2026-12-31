/**
 * An answer of clumps in a joined ground, mended until the ladder finishes its
 * board at the tier (`sample.clumps`), on the `clumping` fixture.
 */

import { describe, expect, it } from "vitest";
import * as clumping from "../../generated/engine/testing/fixtures/clumping/clumping.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import { newDealCensus, takingCensus } from "../testing/deal-census.ts";
import { encodeAnswer } from "./answer.ts";
import { type FillBoard, newBoard, paramSpaceOf } from "./board.ts";
import { drawClumps, mendedClumps } from "./deal/clumps.ts";
import { dealContext } from "./deal/context.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import type { ClumpsSample } from "./sample.ts";
import { solveBoard } from "./solving.ts";

const { TIER } = clumping;
const sample: ClumpsSample = { clumps: { value: 2, most: "w", alone: 0.3 }, rest: 1 };

/** The board dealt at `size` and `diff` from `seed`, and its answer. */
function dealt(size: number, diff: number, seed: string): [FillBoard, string] {
  const p = { w: size, h: size, diff };
  const { desc, aux } = dealFill(clumping, clumping.deal, p, randomNew(seed));
  const sp = paramSpaceOf(clumping, p);
  const { clues } = descValue(decodeDesc(clumping.deal, sp, clumping.clueMax, desc));
  return [newBoard(clumping, size, size, clues), aux];
}

/** The sizes of the clumps of `g`, on a board `w` wide. */
function clumpSizes(g: ArrayLike<number>, w: number, h: number): number[] {
  const sp = paramSpaceOf(clumping, { w, h });
  const seen = new Set<number>();
  const sizes: number[] = [];
  for (const c of sp.cells) {
    if (g[c] !== 2 || seen.has(c)) continue;
    const clump = clumping.oneInGroup_number(g, sp, c);
    for (const d of clump) seen.add(d);
    sizes.push(clump.length);
  }
  return sizes;
}

describe("clumps in a joined ground", () => {
  it("deals each tier a board it finishes and the tier below does not", () => {
    for (const [size, diff, below] of [
      [5, TIER.easy, null],
      [7, TIER.normal, TIER.easy],
    ] as const)
      for (const seed of ["a", "b", "c"]) {
        const [board, aux] = dealt(size, diff, seed);
        const got = solveBoard(clumping, board, diff);
        expect(got.verdict).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        if (below !== null)
          expect(solveBoard(clumping, board, below).verdict).toBe("unsolved");
      }
  });

  it("keeps its clumps within the most, and its single squares to their share", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const [board] = dealt(5, TIER.easy, seed);
      const sizes = clumpSizes(solveBoard(clumping, board, TIER.easy).values, 5, 5);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(5);
      expect(sizes.filter((n) => n === 1).length).toBeLessThanOrEqual(
        0.3 * sizes.length,
      );
    }
  });

  it("mends draws the ladder stops on", () => {
    const p = { w: 7, h: 7, diff: TIER.normal };
    const cx = dealContext(clumping, clumping.deal, p, randomNew("mend"));
    let drawn = 0;
    let mended = 0;
    const census = newDealCensus();
    takingCensus(census, () => {
      for (let tries = 0; drawn < 12 && tries < 400; tries++) {
        const g = drawClumps(sample, cx);
        if (g === null) continue;
        drawn++;
        if (mendedClumps(sample, cx, g, TIER.normal) !== null) mended++;
      }
    });
    expect(drawn).toBe(12);
    expect(mended).toBeGreaterThan(0);
    expect(cx.spent.moves).toBeGreaterThan(0);
  });
});
