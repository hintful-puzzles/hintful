/**
 * A deal of tetrominoes with a region grown round each, on the `quartering`
 * fixture (`sample.tetrominoes`, `deal/tetrominoes.ts`), and the rules read
 * by `tetrominoes_in(S)` and `tetromino(x)`.
 */

import { describe, expect, it } from "vitest";
import * as quartering from "../../generated/engine/testing/fixtures/quartering/quartering.compiled.ts";
import { TETROMINOES } from "../board/tetrominoes.ts";
import { descValue } from "../contract/desc-error.ts";
import { randomNew } from "../random/index.ts";
import {
  describedSpace,
  type Partition,
  tetromino,
  tetrominoCells,
  tetrominoesIn,
  tetrominoShape,
} from "../solve/describe-runtime.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { encodeAnswer } from "./answer.ts";
import { newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { solveBoard } from "./solving.ts";

describe("a deal of tetrominoes", () => {
  it("deals a board its tier finishes and the tier below does not", () => {
    for (const diff of [quartering.TIER.easy, quartering.TIER.normal])
      for (const seed of ["four-a", "four-b", "four-c"]) {
        const p = { w: 7, h: 6, diff };
        const { desc, aux } = dealFill(quartering, quartering.deal, p, randomNew(seed));
        const sp = paramSpaceOf(quartering, p);
        const { clues } = descValue(
          decodeDesc(quartering.deal, sp, quartering.clueMax, desc),
        );
        const board = newBoard(quartering, 7, 6, clues);
        const got = solveBoard(quartering, board, diff);
        expect(got.verdict).toBe("solved");
        expect(encodeAnswer(got.values)).toBe(aux);
        if (diff > 0)
          expect(solveBoard(quartering, board, diff - 1).verdict).not.toBe("solved");
        for (const cells of (clues["region"] as Partition).cells) {
          const shape = tetromino(
            sp,
            cells.filter((c) => got.values[c] === 1),
          );
          expect(TETROMINOES.letters[shape]).toMatch(/[ILST]/);
        }
      }
  });
});

describe("a part's piece drawn as one body", () => {
  it("joins the shaded squares of one region, and not of two", () => {
    const game = fillGame("quartering", quartering);
    const p = { w: 6, h: 6, diff: quartering.TIER.easy };
    const { desc } = dealFill(quartering, quartering.deal, p, randomNew("drawn"));
    const { clues } = descValue(
      decodeDesc(
        quartering.deal,
        paramSpaceOf(quartering, p),
        quartering.clueMax,
        desc,
      ),
    );
    const { of } = clues["region"] as Partition;
    /** How many corners the two squares' pieces have, `a` and the next. */
    const corners = (a: number): number =>
      renderScenario({
        game,
        id: `6x6de:${desc}`,
        moves: [{ set: [a, 1, a + 1, 1] }],
      }).recording.ops.reduce(
        (n, o) => (o.op === "polygon" ? n + o.points.length : n),
        0,
      );
    const pairs = Array.from({ length: 36 }, (_, c) => c).filter((c) => c % 6 < 5);
    const same = pairs.find((c) => of[c] === of[c + 1]) as number;
    const apart = pairs.find((c) => of[c] !== of[c + 1]) as number;
    // A side that joins is square, where one that ends is rounded.
    expect(corners(same)).toBeLessThan(corners(apart));
  });
});

describe("the places of a tetromino within a set of squares", () => {
  const sp = describedSpace([], 4, 4);

  it("are every way one lies in them, each of the shape its squares are", () => {
    // On a 4x4: 8 I, 9 O, and 48 L, 24 S and 24 T, a place a box they fit.
    const all = tetrominoesIn(sp, sp.cells);
    const count = [0, 0, 0, 0, 0];
    for (const p of all) {
      count[tetrominoShape(sp, p)]++;
      expect(tetromino(sp, tetrominoCells(sp, p))).toBe(tetrominoShape(sp, p));
    }
    expect(count).toEqual([8, 48, 9, 24, 24]);
  });

  it("take no square outside them", () => {
    const S = [0, 1, 2, 3, 6];
    expect(tetrominoesIn(sp, S).map((p) => tetrominoCells(sp, p))).toEqual(
      expect.arrayContaining([
        [0, 1, 2, 3],
        [0, 1, 2, 6],
        [1, 2, 3, 6],
      ]),
    );
    expect(tetrominoesIn(sp, S)).toHaveLength(3);
    expect(tetrominoesIn(sp, [0, 1, 6, 7])).toEqual([]);
  });
});
