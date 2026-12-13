/**
 * Words hidden as trails, on the `spelling` fixture: the clue read off a
 * board's letters as it loads (`deal.spelled`), the deal that lays the words
 * (`deal.sample.words`), and its game ID's two segments.
 */

import { describe, expect, it } from "vitest";
import * as spelling from "../../generated/engine/testing/fixtures/spelling/spelling.compiled.ts";
import { randomNew } from "../random/index.ts";
import { fixtureGame } from "../testing/fixture-games.ts";
import { walkHint } from "../testing/plan-walk.ts";
import { type FillBoard, paramSpaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";

const game = fixtureGame("spelling");
const params = game.decodeParams("3x2n2de");
/** `cat` over `pen`. */
const LETTERS = "catpen";
/** Two words of three letters, then the letters. */
const DESC = "33,catpen";

const spell = (places: readonly number[]): string => {
  const cells = places.flatMap((p, c) => (p > 0 ? [[p, c]] : []));
  return cells
    .sort((a, b) => a[0] - b[0])
    .map(([, c]) => LETTERS[c])
    .join("");
};

describe("a clue spelled by the board's letters", () => {
  it("holds every trail that reads a word of a listed length, each way", () => {
    const board = game.newState(params, DESC) as FillBoard<spelling.Dealt>;
    const words = board.dealt.trail.pos.map(spell);
    expect(words).toContain("cat");
    expect(words).toContain("pen");
    expect(words).toContain("pea");
  });

  it("is read through by a technique, and the hint plays it", () => {
    const board = game.newState(params, DESC);
    expect(walkHint(game, board, { asks: 20 }).solved).toBe(true);
  });
});

describe("a board of words laid as trails", () => {
  const big = game.decodeParams("4x4n3de");

  it("is dealt with as many words as asked, and the hint finishes it", () => {
    for (const seed of ["a", "b", "c"]) {
      const { desc } = game.newDesc(big, randomNew(seed));
      const [lengths, grid] = desc.split(",");
      expect(lengths).toHaveLength(3);
      const letters = grid.replace(/[0-9]+/g, "").length;
      expect([...lengths].reduce((n, c) => n + Number(c), 0)).toBe(letters);
      const board = game.newState(big, desc);
      expect(walkHint(game, board, { asks: 60, mistakes: true }).solved).toBe(true);
    }
  });

  it("writes runs of dark squares as their length", () => {
    const { desc } = game.newDesc(big, randomNew("a"));
    expect(desc).toMatch(/^[3-8]{3},[a-z0-9]+$/);
    expect(desc).toMatch(/[0-9]/g);
  });

  it("refuses a count of words the grid cannot take", () => {
    expect(game.validateParams?.(game.decodeParams("4x4n12de"), true)).not.toBeNull();
    expect(game.validateParams?.(big, true)).toBeNull();
  });

  it("writes back the ID it reads, dark squares at its end among it", () => {
    const params = game.decodeParams("3x3n2de");
    const desc = "33,cat1pen2";
    const board = game.newState(params, desc) as FillBoard<spelling.Dealt>;
    const sp = paramSpaceOf(spelling, { w: 3, h: 3 });
    expect(
      encodeDesc(spelling as never, spelling.deal as never, sp, board.dealt as never),
    ).toBe(desc);
  });
});
