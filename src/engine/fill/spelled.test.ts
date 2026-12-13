/**
 * Words hidden as trails, on the `spelling` fixture: the clue read off a
 * board's letters as it loads (`deal.spelled`), the deal that lays the words
 * (`deal.sample.words`), and its game ID's two segments.
 */

import { describe, expect, it } from "vitest";
import * as spelling from "../../generated/engine/testing/fixtures/spelling/spelling.compiled.ts";
import { FREE } from "../color/colors.ts";
import { randomNew } from "../random/index.ts";
import { fixtureGame } from "../testing/fixture-games.ts";
import { walkHint } from "../testing/plan-walk.ts";
import { renderScenario } from "../testing/render-scenario.ts";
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

describe("boxes filled from the drawn lines", () => {
  const sp = paramSpaceOf(spelling, { w: 3, h: 2 });
  const TILE = 32;
  /** The board's palette, and its inks by label. */
  const colors = game.colors([1, 1, 1]);
  const inks = FREE.map(String);
  const inked = (slot: number): string => String(colors[slot]);

  /** What a frame writes beneath the board, and in which inks its lines and
   * boxes are filled, after a line along each of `ways`, each square to the
   * next. */
  const frame = (...ways: number[][]) => {
    const set = ways.flatMap((way) =>
      way.slice(1).flatMap((c, i) => {
        const from = way[i];
        return [sp.edgeOf(from, c), from < c ? 1 : 3];
      }),
    );
    const { recording } = renderScenario({
      game,
      id: `3x2n2de:${DESC}`,
      moves: set.length === 0 ? [] : [{ set }],
    });
    const texts = recording.ops.flatMap((o) => (o.op === "text" ? [o] : []));
    // The letters on the board come first, then the boxes', beneath it.
    const foot = Math.max(...texts.slice(0, LETTERS.length).map((o) => o.y)) + TILE / 2;
    return {
      boxed: texts
        .filter((o) => o.y > foot)
        .map((o) => o.text)
        .join(""),
      /** The boxes' letters' colors, by the box's ink behind each. */
      filled: inks.filter((ink) =>
        recording.ops.some(
          (o) => o.op === "rect" && inked(o.color) === ink && o.y > foot,
        ),
      ),
      /** The colors of the letters' discs on the board. */
      discs: recording.ops.flatMap((o) =>
        o.op === "circle" && o.cy < foot && inks.includes(inked(o.fill))
          ? [inked(o.fill)]
          : [],
      ),
    };
  };

  it("shows nothing written while no piece is a word", () => {
    expect(frame()).toEqual({ boxed: "", filled: [], discs: [] });
  });

  it("fills the first box of its length, and colors the piece's discs", () => {
    expect(frame([3, 4, 5])).toEqual({
      boxed: "PEN",
      filled: [inks[0]],
      // Three letters' discs, and the ring round the word's first.
      discs: [inks[0], inks[0], inks[0], inks[0]],
    });
  });

  it("fills the boxes in reading order, a color a box", () => {
    const both = frame([3, 4, 5], [0, 1, 2]);
    expect(both.boxed).toBe("CATPEN");
    expect(both.filled).toEqual([inks[0], inks[1]]);
  });

  it("fills none from a line that runs the word backwards", () => {
    expect(frame([2, 1, 0]).boxed).toBe("");
  });

  it("fills none from a piece longer than the word in it", () => {
    expect(frame([0, 1, 2, 5]).boxed).toBe("");
  });
});
