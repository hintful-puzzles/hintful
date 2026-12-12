/**
 * A clue kind each part holds a set of values of that no other part holds
 * (`deal.everySet`), on the `matching` fixture: Dominosa's rules and plainest
 * techniques, whose ladder finishes few tilings numbered at random.
 */

import { describe, expect, it } from "vitest";
import * as matching from "../../generated/engine/testing/fixtures/matching/matching.compiled.ts";
import { newDealCensus, takingCensus } from "../contract/deal-census.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf, solveBoard } from "./board.ts";
import { setExchanges, setsOf } from "./deal/every-set.ts";
import { partsOf } from "./deal/once-each.ts";
import { dealSwapped } from "./deal/swapped.ts";
import { dealFill, fillDraws } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";

/** A board of `matching` dealt at `diff` for sets to `n`, its numbers and
 * its answer. */
function dealt(n: number, diff: number, seed: string) {
  const p = { w: n + 2, h: n + 1, sizes: { n }, diff };
  const { desc, aux } = dealFill(matching, matching.deal, p, randomNew(seed));
  const sp = paramSpaceOf(matching, p);
  const clues = descValue(decodeDesc(matching.deal, sp, matching.clueMax, desc));
  const board = newBoard(matching, p.w, p.h, { ...clues, n } as matching.Dealt);
  return { board, aux, sp };
}

/** The set of numbers on each part of the answer `g`, written. */
function setsHeld(
  g: Uint8Array,
  sp: ReturnType<typeof paramSpaceOf>,
  numbers: ArrayLike<number>,
): string[] {
  return partsOf(matching.deal.sample as WallsSample, sp, g)
    .map((cells) =>
      cells
        .map((c) => numbers[c])
        .sort((a, b) => a - b)
        .join(""),
    )
    .sort();
}

const everyDomino = (n: number) => setsOf(0, n, 2).map((set) => set.join(""));

describe("a set of numbers on each domino, every set once", () => {
  it("lists every set of a size, each value as often as a part may hold it", () => {
    expect(setsOf(0, 2, 2).map((s) => s.join(""))).toEqual([
      "00",
      "01",
      "02",
      "11",
      "12",
      "22",
    ]);
    expect(setsOf(1, 3, 3)).toHaveLength(10);
  });

  it("deals each tier below the search's a board its ladder finishes, and not the one below", () => {
    const { easy, normal } = matching.TIER;
    for (const n of [3, 6, 9])
      for (const tier of [easy, normal])
        for (const seed of ["a", "b"]) {
          const { board, aux, sp } = dealt(n, tier, `${n}${tier}${seed}`);
          const got = solveBoard(matching, board, tier);
          expect(got.verdict, `${n} ${tier} ${seed}`).toBe("solved");
          expect(encodeAnswer(got.values)).toBe(aux);
          if (tier > easy)
            expect(solveBoard(matching, board, tier - 1).verdict).not.toBe("solved");
          expect(setsHeld(got.values, sp, board.dealt.number.valueAt)).toEqual(
            everyDomino(n),
          );
        }
  });

  it("deals an Unreasonable board of one answer, its own, that the ladder stops short of", () => {
    for (const n of [3, 6])
      for (const seed of ["a", "b", "c"]) {
        const { board, aux } = dealt(n, matching.TIER.unreasonable, `${n}${seed}`);
        expect(solveBoard(matching, board, matching.TIER.normal).verdict).toBe(
          "unsolved",
        );
        const found = searchBoard(matching, board);
        expect(found.kind).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("mends a tiling rather than drawing it again until it suits the ladder", () => {
    // Numbered at random, a tiling is an Easy board of order 9 once in
    // hundreds of draws.
    const census = newDealCensus();
    const p = { w: 11, h: 10, sizes: { n: 9 }, diff: matching.TIER.easy };
    for (let s = 0; s < 6; s++)
      takingCensus(census, () =>
        dealFill(matching, matching.deal, p, randomNew(`mend-${s}`)),
      );
    expect(census.tries.get("fill: deal")).toBeLessThan(18);
  });

  it("exchanges the sets of a board only while the search proves one answer", () => {
    const p = { w: 8, h: 7, sizes: { n: 6 }, diff: matching.TIER.unreasonable };
    for (const seed of ["a", "b", "c", "d"]) {
      const { cx, draw, sample } = fillDraws(
        matching,
        matching.deal,
        p,
        randomNew(seed),
      );
      const { desc, aux } = dealSwapped(cx, draw, p.diff - 1, "number", (g) =>
        setExchanges(cx, sample as WallsSample, g),
      );
      const clues = descValue(decodeDesc(matching.deal, cx.sp, matching.clueMax, desc));
      const found = searchBoard(
        matching,
        newBoard(matching, p.w, p.h, { ...clues, n: 6 } as matching.Dealt),
      );
      expect(found.kind, seed).toBe("one");
      if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
    }
  });
});
