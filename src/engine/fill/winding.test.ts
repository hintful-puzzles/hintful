/**
 * The `winding` fixture: a wide domain (`wide: true`), whose values pass what a
 * mask of candidates holds, with the board's values and the marks its ladder
 * reads them on; the tour its deal lays; its outline, which a setting shapes
 * and a variation rims; and the numbers that variation moves out to arrows. A plain 7x7 board numbers 49 squares.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { COL_ERROR, COL_FLASH } from "../color/roles.ts";
import { descValue } from "../contract/desc-error.ts";
import { presetMenu } from "../game-id/param-label.ts";
import { paramsError } from "../game-id/params.ts";
import { newCursor } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { solve } from "./answer.ts";
import { asDealt, newBoard, paramSpaceOf } from "./board.ts";
import { dealFill } from "./deal.ts";
import { decodeDesc, encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import { fillParams, startSettings } from "./game-id.ts";
import { applyMove } from "./notes.ts";
import type { FillUi } from "./play.ts";
import {
  SEQUENCE_ARROW,
  SEQUENCE_DONE,
  SEQUENCE_ENTRY,
  SEQUENCE_GIVEN,
  SEQUENCE_INK,
  SEQUENCE_PATH,
  sequenceRender,
} from "./sequence/draw.ts";
import { newSequenceUi, sequenceUi } from "./sequence/selection.ts";
import { isAnswerOf, solveBoard } from "./solving.ts";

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
  const link = clueList([], [], 2 * W * (W - 1) + 2 * (W - 1) ** 2);
  const clues = { number, wall: none, arrow: none, link, ...PLAIN, top: CELLS };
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
    expect(asDealt(stepping, board).values).toEqual(board.values);
  });
});

/** The board `desc` deals for the params `p`, as the game builds it. */
function boardOf(p: Shaped, desc: string) {
  const sp = paramSpaceOf(stepping, p);
  const variations = p.variations ?? [];
  const read = descValue(
    decodeDesc<stepping.Dealt>(stepping.deal, sp, stepping.clueMax, desc, {
      variations,
      sizes: p.sizes,
    }),
  ).clues;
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
      expect(
        encodeDesc(stepping, stepping.deal, sp, board.dealt as stepping.Dealt),
      ).toBe(desc);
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
      const { number, arrow } = board.dealt as stepping.Dealt;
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
      const { number, arrow, wall } = board.dealt as stepping.Dealt;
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
      expect(
        encodeDesc(stepping, stepping.deal, sp, board.dealt as stepping.Dealt),
      ).toBe(desc);
    }
    // The corner arrow 16, the rest of the ring as walls, and the number 1 in
    // the first square inside it.
    const board = boardOf(framedP, "16F1cBdBdBdG");
    expect([...(board.dealt as stepping.Dealt).arrow.at]).toEqual([0]);
    expect([...(board.dealt as stepping.Dealt).arrow.v]).toEqual([16]);
    expect(board.values[0]).toBe(17);
    expect(board.values[S + 1]).toBe(1);
  });

  it("takes no number on a rim the board has not got", () => {
    const board = boardOf(p, "9o");
    expect((board.dealt as stepping.Dealt).arrow.at).toHaveLength(0);
    expect([...(board.dealt as stepping.Dealt).number.at]).toEqual([0]);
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
    expect(refusal("5x5mFde")).toBe(
      "Difficulty must be Normal or Tricky while Framed is on.",
    );
  });

  it("refuses a value a ruleset leaves out", () => {
    const p = game.decodeParams("5x5mSdn");
    p.sizes = { ...p.sizes, moves: 0, shape: 1 };
    expect(paramsError(game, p, true)).toContain("Board shape");
  });
});

describe("a flag of the deal's in the hide", () => {
  const winding = fillGame("winding", stepping);
  /** The numbers given by one deal of `params`, each square's or 0. */
  const givens = (params: string, seed: string): number[] => {
    const p = winding.decodeParams(params);
    const { desc } = winding.newDesc(p, randomNew(seed));
    return Array.from(winding.newState(p, desc).values);
  };

  it("keeps the last number given where it says so, and hides it where not", () => {
    const seeds = ["a", "b", "c", "d", "e", "f"];
    for (const seed of seeds) {
      const kept = givens("5x5mCEdn", seed);
      expect(kept).toContain(1);
      expect(kept).toContain(25);
    }
    expect(seeds.map((s) => givens("5x5mCdn", s)).some((g) => !g.includes(25))).toBe(
      true,
    );
  });

  it("leaves the givens turned a half onto themselves, a kept one's too", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const g = givens("5x5mCEdnS", seed);
      expect(g.map((v) => v > 0)).toEqual(g.map((v) => v > 0).reverse());
    }
  });
});

describe("a board of an outline a setting gives", () => {
  const winding = fillGame("winding", stepping);
  const turned = (params: string): string | null => {
    const t = winding.transposeParams?.(winding.decodeParams(params)) ?? null;
    return t === null ? null : winding.encodeParams(t, true);
  };

  it("turns on its side where it is a rectangle, and not where a hexagon", () => {
    expect(turned("4x6mCdn")).toBe("6x4mCdn");
    expect(turned("4x6mFdn")).toBe("6x4mFdn");
    expect(turned("5x5mH")).toBeNull();
    expect(turned("5x5mX")).toBeNull();
  });

  it("is named on the menu by the code its settings are written as", () => {
    const menu = JSON.stringify(presetMenu(winding));
    expect(menu).toContain('"shape":2');
  });

  it("is refused a tier by the measure, in its own words", () => {
    const p = winding.decodeParams("2x2mCdh");
    expect(paramsError(winding, p, true)).toBe("No 2x2 Corners puzzle is Hard.");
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

const render = sequenceRender(stepping);
const TS = 40;

type Board = ReturnType<typeof boardOf>;

/** A `Ui` the path is drawn under, holding nothing. */
function idleUi(): FillUi {
  const ui = { cursor: newCursor(), cursorFromKeyboard: false } as FillUi;
  sequenceUi.put(ui, newSequenceUi());
  return ui;
}

/** What a redraw of `board` into `ds` draws. */
function redrawn(board: Board, ds = render.newDrawState(board, TS), flash = NO_FLASH) {
  const dr = new RecordingDrawing(render.colors(DEFAULT_BACKGROUND));
  const ui = idleUi();
  render.redraw(dr, ds, { prev: null, state: board, dir: 1, ui, animTime: 0, flash });
  return dr.ops;
}

/** The board `desc` deals for `params`, with `set` placed, one square and its
 * number after another, and the frame it draws from nothing. */
function frameOf(params: string, desc: string, set: number[] = [], flash = NO_FLASH) {
  const dealtBoard = boardOf(game.decodeParams(params) as Shaped, desc);
  const board =
    set.length === 0 ? dealtBoard : applyMove(stepping, dealtBoard, { set });
  const ds = render.newDrawState(board, TS);
  const ops = redrawn(board, ds, flash);
  const texts = opsOfKind(ops, "text");
  return {
    board,
    ds,
    ops,
    /** The color the number `text` is written in. */
    inks: (text: string) => texts.filter((t) => t.text === text).map((t) => t.color),
    lines: (color: number) => opsOfKind(ops, "line").filter((l) => l.color === color),
  };
}

// 4x4, corners included, 1 given on the first square.
const BARE = ["4x4mCde", "1o"] as const;

describe("a numbered path drawn", () => {
  it("keeps every grid line on the board at an odd tile size", () => {
    const b = boardOf(game.decodeParams(BARE[0]) as Shaped, BARE[1]);
    const ts = 41;
    const dr = new RecordingDrawing(render.colors(DEFAULT_BACKGROUND));
    const ui = idleUi();
    render.redraw(dr, render.newDrawState(b, ts), {
      prev: null,
      state: b,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    const points = opsOfKind(dr.ops, "polygon").flatMap((p) => p.points);
    const size = render.computeSize({ w: 4, h: 4, diff: 0 }, ts);
    expect(Math.min(...points.map((p) => p[0]))).toBe(0);
    expect(Math.max(...points.map((p) => p[0]))).toBe(size.w - 1);
    expect(Math.max(...points.map(([, y]) => y))).toBe(size.h - 1);
  });

  it("draws an arrow from a number to the next beside it", () => {
    const one = frameOf(...BARE);
    expect(one.lines(SEQUENCE_PATH)).toEqual([]);
    expect(one.inks("1")).toEqual([SEQUENCE_INK]);
    const two = frameOf(...BARE, [1, 2]);
    expect(two.inks("2")).toEqual([SEQUENCE_ENTRY]);
    // Both squares draw the whole arrow, each keeping its part.
    expect(two.lines(SEQUENCE_PATH)).toHaveLength(2);
    expect(two.lines(COL_ERROR)).toEqual([]);
    const surfaces = opsOfKind(two.ops, "rect").filter((r) => r.w === TS - 1);
    expect(surfaces.filter((r) => r.color === SEQUENCE_GIVEN)).toHaveLength(1);
  });

  it("strikes two consecutive numbers placed apart, and joins neither", () => {
    const got = frameOf(...BARE, [3, 2]);
    expect(got.lines(SEQUENCE_PATH)).toEqual([]);
    expect(got.lines(COL_ERROR)).toHaveLength(2);
  });

  it("writes a number placed twice in red", () => {
    const got = frameOf(...BARE, [1, 7, 2, 7]);
    expect(got.inks("7")).toEqual([COL_ERROR, COL_ERROR]);
  });

  it("runs the win flash along the path", () => {
    const flash = { time: 0, winning: true, win: (n: number) => (n === 1 ? 1 : 0) };
    const got = frameOf(...BARE, [1, 2], flash as typeof NO_FLASH);
    const lit = opsOfKind(got.ops, "rect").filter((r) => r.color === COL_FLASH);
    expect(lit).toHaveLength(1);
  });

  it("repaints the squares an arrow leaves, and no others", () => {
    const { board, ds } = frameOf(...BARE, [1, 2]);
    const ops = redrawn(applyMove(stepping, board, { set: [1, 0] }), ds);
    expect(opsOfKind(ops, "line")).toEqual([]);
    const surfaces = opsOfKind(ops, "rect").filter((r) => r.w === TS - 1);
    expect(surfaces).toHaveLength(2);
  });

  it("draws each number moved to the rim as an arrow, red off its line", () => {
    // 16 on the corner arrow, pointing along the diagonal, the 1 on it.
    const desc = "16F1cBdBdBdG";
    const at = frameOf("4x4mFdn", desc);
    const arrows = (got: typeof at) =>
      opsOfKind(got.ops, "polygon").filter((o) => o.fill === SEQUENCE_ARROW);
    expect(arrows(at)).toHaveLength(1);
    expect(at.inks("16")).toEqual([SEQUENCE_INK]);
    // Square (2, 2) of the store is on the corner's diagonal, (2, 1) is not.
    expect(frameOf("4x4mFdn", desc, [14, 16]).inks("16")).toEqual([
      SEQUENCE_DONE,
      SEQUENCE_ENTRY,
    ]);
    expect(frameOf("4x4mFdn", desc, [8, 16]).inks("16")).toEqual([
      COL_ERROR,
      SEQUENCE_ENTRY,
    ]);
  });
});

describe.each(OUTLINES)("the squares of shape $shape", ({ shape, size, rows }) => {
  it("are each found where they are drawn, and no square off the board", () => {
    const p = game.decodeParams(`${size}x${size}m${"CHX"[shape]}de`) as Shaped;
    const { desc } = dealFill(stepping, stepping.deal, p, randomNew(`draw${shape}`));
    const board = boardOf(p, desc);
    const lay = render.layout(board, TS);
    const off = new Set([...rows.join("")].flatMap((ch, c) => (ch === "#" ? [c] : [])));
    const on = (c: number): boolean => !off.has(c);
    const canvas = render.computeSize(p, TS);
    for (let c = 0; c < board.values.length; c++) {
      const m = lay.center(c);
      if (!on(c)) {
        expect(lay.cellAt(m, on)).not.toBe(c);
        continue;
      }
      expect(lay.cellAt(m, on)).toBe(c);
      expect(m.x - TS / 2).toBeGreaterThanOrEqual(0);
      expect(m.x + TS / 2).toBeLessThanOrEqual(canvas.w);
      expect(m.y + TS / 2).toBeLessThanOrEqual(canvas.h);
    }
    // Six sides to a sheared or hexagonal square.
    const sides = new Set(
      opsOfKind(redrawn(board), "polygon").map((o) => o.points.length),
    );
    expect(sides.has(6)).toBe(shape !== 0);
  });
});
