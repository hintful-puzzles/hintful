/**
 * An answer divided into rectangles (`walls: rectangles`), stretched by a
 * decimal setting (`stretch`), and a number dealt at a random square of each
 * (`deal.oneIn`), moved inside it at the search tier while the search
 * finds another answer, on the `framing` fixture: Rectangles' rules and the
 * plainest of its techniques.
 */

import { describe, expect, it } from "vitest";
import * as framing from "../../generated/engine/testing/fixtures/framing/framing.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf, solveBoard } from "./board.ts";
import { dealContext } from "./deal/context.ts";
import { partsOf } from "./deal/once-each.ts";
import { oneInMended } from "./deal/one-in.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { dividePartition } from "./divide.ts";
import { fillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";
import type { WallsSample } from "./sample.ts";
import { searchBoard } from "./search.ts";

const game = fillGame("framing", framing);

const params = (w: number, h: number, e = 0, diff = framing.TIER.easy): FillParams => ({
  w,
  h,
  diff,
  ...(e === 0 ? {} : { settings: { e } }),
});

/** A board of `framing` dealt on `p`, and its answer. */
function dealt(p: FillParams, seed: string) {
  const { desc, aux } = dealFill(framing, framing.deal, p, randomNew(seed));
  const sp = paramSpaceOf(framing, p);
  const clues = descValue(decodeDesc(framing.deal, sp, framing.clueMax, desc));
  return { board: newBoard(framing, p.w, p.h, clues as framing.Dealt), aux, sp };
}

/** Whether the cells `cells` of a board `w` wide fill the rectangle they
 * span. */
function isRectangle(cells: readonly number[], w: number): boolean {
  const xs = cells.map((c) => c % w);
  const ys = cells.map((c) => Math.floor(c / w));
  const across = Math.max(...xs) - Math.min(...xs) + 1;
  const down = Math.max(...ys) - Math.min(...ys) + 1;
  return across * down === cells.length;
}

describe("an answer divided into rectangles, a number in each", () => {
  it("deals a board the ladder finishes, each region a rectangle holding its size once", () => {
    for (const [w, h, e] of [
      [7, 7, 0],
      [8, 10, 0],
      [8, 10, 1],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, e);
        const { board, aux, sp } = dealt(p, `${w}x${h}e${e}${seed}`);
        const got = solveBoard(framing, board, framing.TIER.easy);
        expect(got.verdict, `${w}x${h}e${e} ${seed}`).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        const regions = partsOf(framing.deal.sample as WallsSample, sp, got.values);
        const { at, v } = board.dealt.number;
        for (const cells of regions) {
          expect(isRectangle(cells, w)).toBe(true);
          const held = [...at.keys()].filter((q) => cells.includes(at[q]));
          expect(held).toHaveLength(1);
          expect(v[held[0]]).toBe(cells.length);
        }
      }
  });

  it("divides into rectangles of two squares or more, fewer of them as the board is stretched", () => {
    const sp = paramSpaceOf(framing, { w: 12, h: 12 });
    const count = (e: number): number => {
      let parts = 0;
      for (let s = 0; s < 40; s++) {
        const part = dividePartition(
          { rectangles: true, stretch: "e" },
          sp,
          {},
          randomNew(`stretch-${s}`),
          () => e,
        ) as Int32Array;
        const sizes = new Map<number, number>();
        for (const c of sp.cells) sizes.set(part[c], (sizes.get(part[c]) ?? 0) + 1);
        for (const n of sizes.values()) expect(n).toBeGreaterThan(1);
        for (const k of sizes.keys())
          expect(
            isRectangle(
              sp.cells.filter((c) => part[c] === k),
              12,
            ),
          ).toBe(true);
        parts += sizes.size;
      }
      return parts;
    };
    // Measured 2026-12-11 on these seeds: 1,076 rectangles unstretched, 440
    // stretched to twice the base grid's sides.
    expect(count(1)).toBeLessThan(count(0) / 2);
  });

  it("writes the stretch in the full ID alone, where it is not 0, and reads it back", () => {
    expect(game.encodeParams(params(8, 10, 0.5), true)).toBe("8x10e0.5de");
    expect(game.encodeParams(params(8, 10, 0.5), false)).toBe("8x10");
    expect(game.encodeParams(params(8, 10), true)).toBe("8x10de");
    expect(game.decodeParams("8x10e0.5de").settings?.["e"]).toBe(0.5);
  });
});

describe("an Unreasonable board, its numbers moved while there is another answer", () => {
  it("deals a board the ladder stops short of and the search proves has one answer", () => {
    for (const [w, h] of [
      [7, 7],
      [8, 10],
    ])
      for (const seed of ["a", "b", "c"]) {
        const p = params(w, h, 0, framing.TIER.unreasonable);
        const { board, aux } = dealt(p, `u${w}x${h}${seed}`);
        expect(solveBoard(framing, board, framing.TIER.easy).verdict).toBe("unsolved");
        const found = searchBoard(framing, board);
        expect(found.kind, `${w}x${h} ${seed}`).toBe("one");
        if (found.kind === "one") expect(encodeAnswer(found.solution)).toBe(aux);
      }
  });

  it("mends a board of several answers to one, each number still in its rectangle", () => {
    const p = params(7, 7, 0, framing.TIER.unreasonable);
    let several = 0;
    let mended = 0;
    for (let s = 0; s < 60; s++) {
      // An answer, and its numbers each at a random square of its rectangle.
      const { board, sp } = dealt(params(7, 7), `mend-${s}`);
      const g = solveBoard(framing, board, framing.TIER.easy).values;
      const rs = randomNew(`mend-pick-${s}`);
      const cx = dealContext(framing, framing.deal, p, rs);
      const drawn = framing.deriveClues(g, sp, {}, {}, (n) => randomUpto(rs, n));
      if (searchBoard(framing, cx.board(drawn)).kind !== "several") continue;
      several++;
      const got = oneInMended(cx, framing.oneIn, g, drawn);
      if (got === null) continue;
      mended++;
      const found = searchBoard(framing, cx.board(got));
      expect(found.kind).toBe("one");
      if (found.kind === "one")
        expect(encodeAnswer(found.solution)).toBe(encodeAnswer(g));
      for (const cells of partsOf(framing.deal.sample as WallsSample, sp, g)) {
        const held = [...got.number.at.keys()].filter((q) =>
          cells.includes(got.number.at[q]),
        );
        expect(held).toHaveLength(1);
        expect(got.number.v[held[0]]).toBe(cells.length);
      }
    }
    // Measured 2026-12-11 on these seeds: 19 of 60 draws had several answers,
    // and the mend gave every one of them one.
    expect(several).toBeGreaterThan(10);
    expect(mended).toBeGreaterThan((several * 3) / 4);
  });
});
