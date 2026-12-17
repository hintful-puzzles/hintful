/**
 * A division whose parts are trees (`division.trees`) and a kind each part
 * holds once of each value (`deal.onceEach`), on the `parting` fixture:
 * Separate's rules and techniques, whose ladder finishes no region with a
 * ring and few boards whose letters are dealt at random; and a clue whose
 * values are letters (`letters`), written, drawn, printed and said as one.
 */

import { describe, expect, it } from "vitest";
import * as parting from "../../generated/engine/testing/fixtures/parting/parting.compiled.ts";
import { newDealCensus, takingCensus } from "../contract/deal-census.ts";
import { DESC_OUT_OF_RANGE, descValue, validateDesc } from "../contract/desc-error.ts";
import { ringless } from "../generate/redivide.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { partsOf } from "./deal/once-each.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import { fillGame } from "./game.ts";
import { fillSlots } from "./render/palette.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";
import { solveBoard } from "./solving.ts";

/** A board of `parting` dealt at `diff`, its letters and its answer. */
function dealt(w: number, h: number, k: number, diff: number, seed: string) {
  const p = { w, h, sizes: { k }, diff };
  const { desc, aux } = dealFill(parting, parting.deal, p, randomNew(seed));
  const sp = paramSpaceOf(parting, p);
  const clues = descValue(decodeDesc(parting.deal, sp, parting.clueMax, desc)).clues;
  return { board: newBoard(parting, w, h, { ...clues, k } as parting.Dealt), aux, sp };
}

/** Each square's region in the answer `g`, numbered. */
function regionsOf(g: Int16Array, sp: ReturnType<typeof paramSpaceOf>): Int32Array {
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
            (board.dealt as parting.Dealt).letter.valueAt[c],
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
    // Measured 2026-12-14 on these seeds: 13 divisions for 12 boards at 6x7
    // in sixes, and 509 swaps; keeping every swap of read letters took
    // 685. Letters redealt at random where no firing read them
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
    expect(census.tries.get("fill: once-each mend (6x7)")).toBeLessThan(600);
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

describe("a clue whose values are letters", () => {
  const game = fillGame("parting", parting);
  const sp = paramSpaceOf(parting, { w: 4, h: 4 });
  // One of each of four letters in each 2x2 block, which the ladder finishes.
  const desc = "ABAADBBDCADCCDCB";
  const id = `4x4n4:${desc}`;
  const p = { ...game.defaultParams(), w: 4, h: 4, sizes: { k: 4 } };

  it("is written in the ID as a capital a square, 0 A, and read back", () => {
    const clues = descValue(
      decodeDesc<parting.Dealt>(parting.deal, sp, parting.clueMax, desc),
    ).clues;
    expect([...clues.letter.v]).toEqual([
      0, 1, 0, 0, 3, 1, 1, 3, 2, 0, 3, 2, 2, 3, 2, 1,
    ]);
    expect(encodeDesc(parting, parting.deal, sp, { ...clues, k: 4 })).toBe(desc);
    // E is past four letters; a lowercase letter and a digit are no capital.
    expect(validateDesc(game, p, "EBAADBBDCADCCDCB")).toBe(DESC_OUT_OF_RANGE);
    for (const bad of ["aBAADBBDCADCCDCB", "0BAADBBDCADCCDCB"])
      expect(validateDesc(game, p, bad)).toMatch(/"[a0]"/);
    expect(validateDesc(game, p, desc)).toBeNull();
  });

  it("is drawn and printed as its letter, on no lifted square", () => {
    const ops = renderScenario({ game, id }).recording.ops;
    const texts = ops.flatMap((o) => (o.op === "text" ? [o.text] : []));
    expect(texts.sort()).toEqual([..."AAAABBBBCCCCDDDD"]);
    // Every square holds a letter, so none is told apart as a given.
    const given = fillSlots(parting.play, true).COL_GIVEN;
    expect(ops.filter((o) => o.op === "rect" && o.color === given)).toEqual([]);
    const state = game.newState(p, desc);
    expect(game.textFormat?.(state)).toMatch(/\| A {3}B {3}A {3}A \|/);
  });

  it("is said by the hint as its letter", () => {
    let at = game.newState(p, desc);
    const said: string[] = [];
    for (let k = 0; game.status(at) !== "solved" && k < 60; k++) {
      const got = game.hint.plan(at, undefined, game.newUi(at));
      if (!got.ok) throw new Error("no plan");
      said.push(got.steps[0].explanation);
      at = game.executeMove(at, got.steps[0].move);
    }
    expect(game.status(at)).toBe("solved");
    const words = said.join("\n");
    expect(words).toMatch(/\b(two [ABCD]s|this [ABCD])\b/);
    expect(words).not.toMatch(/two [0-9]s|this [0-9]\b/);
  });
});
