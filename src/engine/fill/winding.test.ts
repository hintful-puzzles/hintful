/**
 * The `winding` fixture: a wide domain (`wide: true`), whose values pass what a
 * mask of candidates holds, with the board's values and the marks its ladder
 * reads them on; the tour its deal lays; its outline, which a setting shapes
 * and a variation rims; and the numbers that variation moves out to arrows. A plain 7x7 board numbers 49 squares.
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
  const none = clueList([], [], CELLS);
  const clues = { number, wall: none, arrow: none, ...PLAIN, top: CELLS };
  return newBoard(stepping, W, W, clues);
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

/** The store of a board by its shape, and the squares off it, the store drawn
 * a row a string, `#` off. The rectangle is 4x4 and the others 5x5: a framed
 * 5x5 rectangle has about as many rim squares as numbers, so every number but
 * one moves out, and the fixture's ladder seldom finishes that. */
const OUTLINES = [
  { shape: 0, size: 4, rows: ["....", "....", "....", "...."] },
  {
    shape: 1,
    size: 5,
    rows: ["##.....", "##.....", "#.....#", "#.....#", ".....##"],
  },
  { shape: 2, size: 5, rows: ["##...", "#....", ".....", "....#", "...##"] },
];

/** The same store with a ring of squares off the board round it. */
const framed = (rows: readonly string[]): string[] => {
  const ring = "#".repeat(rows[0].length + 2);
  return [ring, ...rows.map((r) => `#${r}#`), ring];
};

describe.each(OUTLINES)("a board of shape $shape", ({ shape, size, rows }) => {
  describe.each([false, true])("framed: %s", (rimmed) => {
    const drawn = rimmed ? framed(rows) : rows;
    const off = [...drawn.join("")].flatMap((ch, c) => (ch === "#" ? [c] : []));
    const p: Shaped = {
      w: size,
      h: size,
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

describe("numbers moved out to a rim's arrows", () => {
  const p: Shaped = { w: 4, h: 4, diff: stepping.TIER.normal, sizes: PLAIN };
  const framedP: Shaped = { ...p, variations: ["Framed"] };
  /** The store's side, the rim included. */
  const S = 6;
  const rim = (c: number): boolean =>
    c < S || c >= S * (S - 1) || c % S === 0 || c % S === S - 1;
  const online = (a: number, c: number): boolean => {
    const [ax, ay, x, y] = [a % S, Math.floor(a / S), c % S, Math.floor(c / S)];
    if (ay > 0 && ay < S - 1) return y === ay;
    if (ax > 0 && ax < S - 1) return x === ax;
    return Math.abs(x - ax) === Math.abs(y - ay);
  };
  const deals = ["a", "b", "c", "d"].map((seed) => {
    const { desc } = dealFill(stepping, stepping.deal, framedP, randomNew(seed));
    const board = boardOf(framedP, desc);
    const { values } = solveBoard(stepping, board, framedP.diff);
    return { desc, board, values };
  });

  it("gives every number once, on its square or on an arrow along its line", () => {
    for (const { board, values } of deals) {
      const { number, arrow } = board.dealt;
      expect(arrow.at.length).toBeGreaterThan(10);
      expect([...number.v, ...arrow.v].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 16 }, (_, i) => i + 1),
      );
      arrow.at.forEach((a, k) => {
        expect(rim(a)).toBe(true);
        expect(online(a, values.indexOf(arrow.v[k]))).toBe(true);
      });
    }
  });

  it("keeps a kept number on its square, and moves every other it can", () => {
    for (const { board } of deals) {
      const { number, arrow, wall } = board.dealt;
      const free = [...wall.at].filter((a) => arrow.valueAt[a] < 0);
      expect(number.v).toContain(1);
      number.at.forEach((c, k) => {
        if (number.v[k] === 1) return;
        expect(free.filter((a) => online(a, c))).toEqual([]);
      });
    }
  });

  it("deals a board its tier finishes and the tier below does not", () => {
    for (const { board, values } of deals) {
      expect(isAnswerOf(stepping, board, values)).toBe(true);
      expect(solveBoard(stepping, board, framedP.diff - 1).verdict).toBe("unsolved");
    }
  });

  it("writes an arrow as its number on its rim square, and reads it back", () => {
    for (const { desc, board } of deals) {
      const sp = paramSpaceOf(stepping, framedP);
      expect(encodeDesc(stepping, stepping.deal, sp, board.dealt)).toBe(desc);
    }
    // The corner arrow 16, the rest of the ring as walls, and the number 1 in
    // the first square inside it.
    const board = boardOf(framedP, "16F1cBdBdBdG");
    expect([...board.dealt.arrow.at]).toEqual([0]);
    expect([...board.dealt.arrow.v]).toEqual([16]);
    expect(board.values[0]).toBe(17);
    expect(board.values[S + 1]).toBe(1);
  });

  it("takes no number on a rim the board has not got", () => {
    const board = boardOf(p, "9o");
    expect(board.dealt.arrow.at).toHaveLength(0);
    expect([...board.dealt.number.at]).toEqual([0]);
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
