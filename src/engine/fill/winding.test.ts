/**
 * The `winding` fixture: a wide domain (`wide: true`), whose values pass what a
 * mask of candidates holds, with the board's values and the marks its ladder
 * reads them on; the tour its deal lays; and its outline, which a setting
 * shapes and a variation rims. A plain 7x7 board numbers 49 squares.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { descValue } from "../contract/desc-error.ts";
import { paramsError } from "../game-id/params.ts";
import { randomNew } from "../random/index.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { solve } from "./answer.ts";
import { asDealt, isAnswerOf, newBoard, paramSpaceOf, solveBoard } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { fillParams, startSettings } from "./game-id.ts";

const W = 7;
const CELLS = W * W;
const PLAIN = { moves: 1, shape: 0 };

/** The path along each row in turn, left to right and back. */
const SNAKE = Array.from({ length: CELLS }, (_, c) => {
  const [x, y] = [c % W, Math.floor(c / W)];
  return y * W + (y % 2 === 0 ? x : W - 1 - x) + 1;
});

/** The board with the snake's numbers on the squares `shown` keeps. */
function dealt(shown: (n: number, c: number) => boolean) {
  const at = [...SNAKE.keys()].filter((c) => shown(SNAKE[c], c));
  const number = clueList(
    at,
    at.map((c) => SNAKE[c]),
    CELLS,
  );
  const wall = clueList([], [], CELLS);
  return newBoard(stepping, W, W, { number, wall, ...PLAIN, top: CELLS });
}

describe("a domain past what a mask holds", () => {
  it("deals each given number on its square, fixed", () => {
    const board = dealt((n) => n % 5 === 0);
    expect(board.values[SNAKE.indexOf(45)]).toBe(45);
    expect(board.fixed[SNAKE.indexOf(45)]).toBe(1);
    expect(board.values[SNAKE.indexOf(44)]).toBe(0);
  });

  it("places numbers past 31 by its ladder, and finishes the board", () => {
    // Every number but each third one from 33 up: each hidden one has one
    // square left beside both its neighbors on the path.
    const board = dealt((n) => n <= 32 || n % 3 !== 0);
    const got = solveBoard(stepping, board, 1);
    expect(got.verdict).toBe("solved");
    expect([...got.values]).toEqual(SNAKE);
  });

  it("judges an answer, and refuses two numbers swapped", () => {
    const board = dealt(() => false);
    expect(isAnswerOf(stepping, board, SNAKE)).toBe(true);
    const swapped = [...SNAKE];
    [swapped[47], swapped[10]] = [swapped[10], swapped[47]];
    expect(isAnswerOf(stepping, board, swapped)).toBe(false);
  });

  it("leaves a board it cannot finish unsolved, with what it placed", () => {
    const board = dealt((n) => n === 1 || n === CELLS);
    const got = solveBoard(stepping, board, 1);
    expect(got.verdict).toBe("unsolved");
    expect(got.values.filter((v) => v !== 0).length).toBeLessThan(CELLS);
    expect(asDealt(board).values).toEqual(board.values);
  });
});

/** The board `desc` deals for the params `p`, as the game builds it. */
function boardOf(p: Shaped, desc: string) {
  const sp = paramSpaceOf(stepping, p);
  const variations = p.variations ?? [];
  const read = descValue(
    decodeDesc<stepping.Dealt>(
      stepping.deal,
      sp,
      stepping.clueMax,
      desc,
      null,
      variations,
      0,
      p.sizes,
    ),
  );
  return newBoard(stepping, sp.w, sp.h, { ...read, ...p.sizes }, variations);
}

interface Shaped {
  w: number;
  h: number;
  diff: number;
  sizes: { moves: number; shape: number };
  variations?: readonly string[];
}

describe("a dealt tour", () => {
  const p = { w: 7, h: 7, diff: stepping.TIER.normal, sizes: PLAIN };

  it("deals numbers past a digit that its ladder finishes to one path", () => {
    const { desc, aux } = dealFill(stepping, stepping.deal, p, randomNew("winding"));
    const board = boardOf(p, desc);
    const solved = solveBoard(stepping, board, p.diff);
    expect(solved.verdict).toBe("solved");
    expect(solveBoard(stepping, board, p.diff - 1).verdict).toBe("unsolved");
    expect([...solved.values].sort((a, b) => a - b)).toEqual(
      SNAKE.map((_, i) => i + 1),
    );
    // Written as more than a digit a square, and read back by Solve: from a
    // board with no number given, which the ladder cannot answer.
    const bare = dealt(() => false);
    const answered = solve(stepping, bare, bare, aux);
    if (!answered.ok) throw new Error("no solve");
    const at = new Map<number, number>();
    const { set = [] } = answered.move;
    for (let i = 0; i < set.length; i += 2) at.set(set[i], set[i + 1]);
    const done = bare.values.map((v, c) => at.get(c) ?? v);
    expect([...done]).toEqual([...solved.values]);
  });
});

/** The store of a board 5 wide and 5 high by its shape, and the squares off
 * it, the store drawn a row a string, `#` off. */
const OUTLINES = [
  { shape: 0, rows: [".....", ".....", ".....", ".....", "....."] },
  {
    shape: 1,
    rows: ["##.....", "##.....", "#.....#", "#.....#", ".....##"],
  },
  { shape: 2, rows: ["##...", "#....", ".....", "....#", "...##"] },
];

/** The same store with a ring of squares off the board round it. */
const framed = (rows: readonly string[]): string[] => {
  const ring = "#".repeat(rows[0].length + 2);
  return [ring, ...rows.map((r) => `#${r}#`), ring];
};

describe.each(OUTLINES)("a board of shape $shape", ({ shape, rows }) => {
  describe.each([false, true])("framed: %s", (rimmed) => {
    const drawn = rimmed ? framed(rows) : rows;
    const off = [...drawn.join("")].flatMap((ch, c) => (ch === "#" ? [c] : []));
    const p: Shaped = {
      w: 5,
      h: 5,
      diff: stepping.TIER.normal,
      sizes: { moves: 1, shape },
      ...(rimmed ? { variations: ["Framed"] } : {}),
    };

    it("is stored as drawn, its path as long as its squares", () => {
      const sp = paramSpaceOf(stepping, p);
      expect([sp.w, sp.h]).toEqual([drawn[0].length, drawn.length]);
      const { desc } = dealFill(stepping, stepping.deal, p, randomNew(`o${shape}`));
      const board = boardOf(p, desc);
      const top = drawn.join("").length - off.length;
      // The desc writes the walls, and every one holds one past the path.
      const walls = off.map((c) => board.values[c]);
      expect(walls).toEqual(off.map(() => top + 1));
      const solved = solveBoard(stepping, board, p.diff);
      expect(solved.verdict).toBe("solved");
      expect([...solved.values].filter((v) => v <= top).sort((a, b) => a - b)).toEqual(
        Array.from({ length: top }, (_, i) => i + 1),
      );
      expect(encodeDesc(stepping, stepping.deal, sp, board.dealt)).toBe(desc);
    });
  });
});

describe("walls written as runs of capitals", () => {
  const p: Shaped = { w: 7, h: 7, diff: 0, sizes: PLAIN };

  it("skips as many squares as the letter says, numbers or blanks either side", () => {
    // 1, then 27 walls, a blank, and the numbers on: 22 squares, so a wall
    // holds 23.
    const rest = Array.from({ length: 20 }, (_, i) => i + 2).join("_");
    const board = boardOf(p, `1ZAa${rest}`);
    expect([...board.values.slice(0, 3)]).toEqual([1, 23, 23]);
    expect(board.values[28]).toBe(0);
    expect(board.values[29]).toBe(2);
  });
});

const defaults = () =>
  startSettings(stepping.deal, { w: 5, h: 5, diff: stepping.TIER.easy }, {});
const game = fillParams(stepping.deal, stepping.tiers, defaults);

/** Why the board `params` names is refused as a full ID's, or `null`. */
const refusal = (params: string): string | null =>
  paramsError(game, game.decodeParams(params), true);

describe("settings written as one letter and a code", () => {
  it("reads each code as its settings, and writes them as that code", () => {
    for (const [params, sizes, variations] of [
      ["5x5mSdn", { moves: 0, shape: 0 }, undefined],
      ["5x5mCdn", { moves: 1, shape: 0 }, undefined],
      ["5x5mHdn", { moves: 1, shape: 1 }, undefined],
      ["5x5mXdn", { moves: 1, shape: 2 }, undefined],
      ["5x5mFdn", { moves: 1, shape: 0 }, ["Framed"]],
    ] as const) {
      const p = game.decodeParams(params);
      expect([p.sizes, p.variations]).toEqual([sizes, variations]);
      expect(game.encodeParams(p, true)).toBe(params);
    }
    // A brief ID writes them too, being the board's shape.
    expect(game.encodeParams(game.decodeParams("5x5mXdn"), false)).toBe("5x5mX");
  });

  it("reads params without the letter as the absent code, not the default", () => {
    expect(defaults().sizes).toEqual({ moves: 1, shape: 0 });
    expect(game.encodeParams(game.decodeParams("5x5de"), true)).toBe("5x5mSde");
  });

  it("reads a second code of the same values, and writes the first", () => {
    expect(game.encodeParams(game.decodeParams("5x5moldde"), true)).toBe("5x5mCde");
  });

  it("refuses a code it does not have", () => {
    expect(() => game.decodeParams("5x5mQde")).toThrow();
  });
});

describe("what a setting leaves of the others", () => {
  it("reads params naming no tier as the next one their settings take", () => {
    expect(game.decodeParams("5x5mC").diff).toBe(stepping.TIER.easy);
    expect(game.decodeParams("5x5mF").diff).toBe(stepping.TIER.normal);
    expect(refusal("5x5mF")).toBeNull();
  });

  it("refuses a tier a variation does not take", () => {
    expect(refusal("5x5mFde")).toBe("Difficulty must be Normal while Framed is on.");
  });

  it("refuses a value a ruleset leaves out", () => {
    const p = game.decodeParams("5x5mSdn");
    p.sizes = { ...p.sizes, moves: 0, shape: 1 };
    expect(paramsError(game, p, true)).toContain("Board shape");
  });
});

describe("a hexagonal outline", () => {
  it("has an odd height, and a width past half of it", () => {
    expect(refusal("5x5mX")).toBeNull();
    expect(refusal("5x4mX")).toBe("Height must be an odd number.");
    expect(refusal("2x5mX")).toBe(
      "Width must be more than half the height for a hexagon grid.",
    );
    expect(refusal("5x4mC")).toBeNull();
  });
});
