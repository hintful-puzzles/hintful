/**
 * A division whose parts are trees (`division.trees`) and a kind each part
 * holds once of each value (`deal.onceEach`), on the `parting` fixture:
 * Separate's rules and techniques, whose ladder finishes no region with a
 * ring and few boards whose letters are dealt at random.
 */

import { describe, expect, it } from "vitest";
import * as parting from "../../generated/engine/testing/fixtures/parting/parting.compiled.ts";
import { newDealCensus, takingCensus } from "../contract/deal-census.ts";
import { descValue } from "../contract/desc-error.ts";
import { ringless } from "../generate/redivide.ts";
import { randomNew } from "../random/index.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf, solveBoard } from "./board.ts";
import { partsOf } from "./deal/once-each.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";

/** A board of `parting` dealt at `diff`, its letters and its answer. */
function dealt(w: number, h: number, k: number, diff: number, seed: string) {
  const p = { w, h, sizes: { k }, diff };
  const { desc, aux } = dealFill(parting, parting.deal, p, randomNew(seed));
  const sp = paramSpaceOf(parting, p);
  const clues = descValue(decodeDesc(parting.deal, sp, parting.clueMax, desc));
  return { board: newBoard(parting, w, h, { ...clues, k } as parting.Dealt), aux, sp };
}

/** Each square's region in the answer `g`, numbered. */
function regionsOf(g: Uint8Array, sp: ReturnType<typeof paramSpaceOf>): Int32Array {
  const sample = parting.deal.sample as WallsSample;
  const out = new Int32Array(sp.cells.length);
  for (const [i, cells] of partsOf(sample, sp, g).entries())
    for (const c of cells) out[c] = i;
  return out;
}

describe("letters once each a region of trees", () => {
  it("deals an Easy board the ladder finishes, each region a tree of k holding each letter once", () => {
    for (const [w, h, k] of [
      [6, 6, 4],
      [6, 7, 6],
      [8, 8, 8],
    ])
      for (const seed of ["a", "b", "c"]) {
        const { board, aux, sp } = dealt(w, h, k, parting.TIER.easy, `${w}${seed}`);
        const got = solveBoard(parting, board, parting.TIER.easy);
        expect(got.verdict, `${w}x${h} ${seed}`).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        const regions = regionsOf(got.values, sp);
        expect(ringless(sp, regions, k)).toBe(true);
        const letters = new Map<number, number[]>();
        for (const c of sp.cells)
          letters.set(regions[c], [
            ...(letters.get(regions[c]) ?? []),
            board.dealt.letter.valueAt[c],
          ]);
        expect(letters.size).toBe((w * h) / k);
        for (const held of letters.values())
          expect([...held].sort((a, b) => a - b)).toEqual(
            Array.from({ length: k }, (_, i) => i),
          );
      }
  });

  it("deals an Unreasonable board of one answer, its own, that the ladder stops short of", () => {
    for (const [w, h, k] of [
      [5, 5, 5],
      [6, 6, 4],
    ])
      for (const seed of ["a", "b", "c"]) {
        const { board, aux } = dealt(w, h, k, parting.TIER.unreasonable, `${w}${seed}`);
        expect(solveBoard(parting, board, parting.TIER.easy).verdict).toBe("unsolved");
        const found = searchBoard(parting, board);
        expect(found.kind).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("swaps letters until the ladder finishes, seldom giving a division up", () => {
    // Measured 2026-12-11 on these seeds: 13 divisions for 12 boards at 6x7
    // in sixes, and 595 swaps; keeping every swap of read letters took
    // 1,197. Letters redealt at random where no firing read them
    // (upstream's) finished 2 divisions in 400 at 6x6 in fours.
    const census = newDealCensus();
    for (let s = 0; s < 12; s++)
      takingCensus(census, () =>
        dealFill(
          parting,
          parting.deal,
          { w: 6, h: 7, sizes: { k: 6 }, diff: parting.TIER.easy },
          randomNew(`swap-${s}`),
        ),
      );
    expect(census.tries.get("fill: deal")).toBeLessThan(24);
    expect(census.tries.get("fill: once-each mend (6x7)")).toBeLessThan(900);
  });

  it("keeps a swap at the search tier only while the search proves one answer", () => {
    // Measured 2026-12-11 on these seeds: one draw a board; keeping every
    // swap left boards of several answers, redrawn, 115 draws for the 8.
    const census = newDealCensus();
    for (let s = 0; s < 8; s++)
      takingCensus(census, () =>
        dealFill(
          parting,
          parting.deal,
          { w: 5, h: 5, sizes: { k: 5 }, diff: parting.TIER.unreasonable },
          randomNew(`one-${s}`),
        ),
      );
    expect(census.tries.get("fill: Unreasonable deal (5x5)")).toBeLessThan(24);
  });

  it("divides into trees where asked, from draws that hold rings", () => {
    const p = { w: 6, h: 6, sizes: { k: 6 }, diff: parting.TIER.easy };
    const sp = paramSpaceOf(parting, p);
    let ringed = 0;
    for (let s = 0; s < 12; s++) {
      const drawn = dividePartition({ equal: 6 }, sp, {}, randomNew(`tree-${s}`));
      if (drawn !== null && !ringless(sp, drawn, 6)) ringed++;
      const trees = dividePartition(
        { equal: 6, trees: true },
        sp,
        {},
        randomNew(`tree-${s}`),
      );
      if (trees === null) throw new Error(`seed ${s}: rings not got rid of`);
      expect(ringless(sp, trees, 6)).toBe(true);
    }
    expect(ringed).toBeGreaterThan(6);
  });
});
