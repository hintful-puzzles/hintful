/**
 * A division sampled as walls and mended where the ladder stops
 * (`sample.mend`), on the `mending` fixture: `fencing`'s rules and
 * Palisade's techniques, which finish no 9x9 division in 200 as drawn.
 */

import { describe, expect, it } from "vitest";
import * as mending from "../../generated/engine/testing/fixtures/mending/mending.compiled.ts";
import { Dsf } from "../board/dsf.ts";
import { newDealCensus, takingCensus } from "../contract/deal-census.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealContext } from "./deal/context.ts";
import { mendedWalls } from "./deal/mend-walls.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import { wallsOf } from "./sample.ts";
import { solveBoard } from "./solving.ts";

const OPEN = 2;
const sample = { walls: { division: { equal: 3 }, value: 1, rest: OPEN } } as const;

/** Whether the ladder finishes answer `g`'s board with every clue shown. */
function finished(g: Int16Array, w: number, h: number): boolean {
  const sp = paramSpaceOf(mending, { w, h });
  const board = newBoard(mending, w, h, mending.deriveClues(g, sp));
  return solveBoard(mending, board, mending.TIER.easy).verdict === "solved";
}

/** The size of each region of answer `g`, by its first square. */
function regionSizes(g: Int16Array, w: number, h: number): number[] {
  const sp = paramSpaceOf(mending, { w, h });
  const dsf = new Dsf(sp.cells.length);
  for (const e of sp.edges)
    if (g[e] === OPEN) dsf.merge(sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]);
  return sp.cells.filter((c) => dsf.canonify(c) === c).map((c) => dsf.size(c));
}

describe("a division mended where the ladder stops", () => {
  it("deals a 9x9 board the ladder finishes, every region three squares", () => {
    for (const seed of ["mend-a", "mend-b"]) {
      const p = { w: 9, h: 9, diff: mending.TIER.easy };
      const { desc, aux } = dealFill(mending, mending.deal, p, randomNew(seed));
      const sp = paramSpaceOf(mending, p);
      const board = newBoard(
        mending,
        9,
        9,
        descValue(decodeDesc(mending.deal, sp, mending.clueMax, desc)).clues,
      );
      const got = solveBoard(mending, board, mending.TIER.easy);
      expect(got.verdict).toBe("solved");
      expect(encodeAnswer(got.values)).toBe(aux);
      expect(new Set(regionSizes(got.values, 9, 9))).toEqual(new Set([3]));
    }
  });

  it("mends a drawn division the ladder stops on into one it finishes", () => {
    const p = { w: 9, h: 9, diff: mending.TIER.easy };
    const cx = dealContext(mending, mending.deal, p, randomNew("mend-draw"));
    // A drawn division the ladder does not finish, as nearly every 9x9 is.
    let parts: Int32Array | null = null;
    for (let tries = 0; parts === null && tries < 20; tries++) {
      const drawn = dividePartition({ equal: 3 }, cx.sp, {}, cx.rs) as Int32Array;
      if (!finished(wallsOf(sample, cx.sp, drawn), 9, 9)) parts = drawn;
    }
    if (parts === null) throw new Error("no division the ladder stops on in 20");
    const g = mendedWalls(sample, cx, parts);
    expect(finished(g, 9, 9)).toBe(true);
    expect(regionSizes(g, 9, 9)).toHaveLength(27);
    expect(new Set(regionSizes(g, 9, 9))).toEqual(new Set([3]));
  });

  it("keeps a step only where it leaves no more edges undecided, so it climbs", () => {
    // Measured 2026-12-11 on these seeds, the mends took 916 steps in all,
    // the most 140; keeping every step took 2,700, the most 718.
    let steps = 0;
    for (let s = 0; s < 12; s++) {
      const p = { w: 9, h: 9, diff: mending.TIER.easy };
      const cx = dealContext(mending, mending.deal, p, randomNew(`m${s}`));
      const drawn = dividePartition({ equal: 3 }, cx.sp, {}, cx.rs) as Int32Array;
      const census = newDealCensus();
      takingCensus(census, () => mendedWalls(sample, cx, drawn));
      steps += census.tries.get("fill: walls mend (9x9)") ?? 0;
    }
    expect(steps).toBeGreaterThan(0);
    expect(steps).toBeLessThan(1_500);
  });
});
