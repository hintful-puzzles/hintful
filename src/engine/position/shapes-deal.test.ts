/** A board of pieces dealt as a shape, or grown by jumps undone. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { type Shapes, shapesStart } from "./shapes-deal.ts";

const PIECE = 1;
const HOLE = 0;
const OFF = 2;
const at = (w: number, x: number, y: number) => y * w + x;

/** A plus of arms one wide, with a hole at one of two cells (a class of one
 * and a class of two), and a board grown from its middle. */
const start = (spans: boolean): Shapes => ({
  shaped: "grid",
  by: "type",
  piece: PIECE,
  hole: HOLE,
  off: OFF,
  boards: [
    {
      squares: (sp) =>
        sp.cells.filter((c) => c % sp.w === 2 || Math.floor(c / sp.w) === 2),
      holes: [(sp) => [at(sp.w, 2, 2)], (sp) => [at(sp.w, 0, 2), at(sp.w, 4, 2)]],
    },
    { seed: (sp) => [at(sp.w, 2, 2)], spans },
  ],
});
const sp = describedSpace([], 5, 5);
const deal = (choice: number, seed: string, spans = true) =>
  shapesStart(start(spans), choice, sp, randomNew(seed));

describe("a board dealt as a shape", () => {
  it("holds a piece on every square but one hole, and nothing off the shape", () => {
    for (let i = 0; i < 20; i++) {
      const grid = deal(0, `shape ${i}`);
      expect(grid.filter((v) => v === HOLE).length).toBe(1);
      expect(grid.filter((v) => v === PIECE).length).toBe(8);
      for (const c of sp.cells) {
        const square = c % 5 === 2 || Math.floor(c / 5) === 2;
        expect(grid[c] === OFF).toBe(!square);
      }
    }
  });

  it("picks a class and then a hole of it, so every hole is dealt", () => {
    const holes = new Set<number>();
    for (let i = 0; i < 60; i++) holes.add(deal(0, `hole ${i}`).indexOf(HOLE));
    expect([...holes].sort((a, b) => a - b)).toEqual([
      at(5, 0, 2),
      at(5, 2, 2),
      at(5, 4, 2),
    ]);
  });
});

describe("a board grown by jumps undone", () => {
  it("touches all four edges where it spans", () => {
    for (let i = 0; i < 30; i++) {
      const grid = deal(1, `spans ${i}`);
      const used = (cs: number[]) => cs.some((c) => grid[c] !== OFF);
      const rows = [0, 1, 2, 3, 4];
      expect(used(rows.map((y) => at(5, 0, y)))).toBe(true);
      expect(used(rows.map((y) => at(5, 4, y)))).toBe(true);
      expect(used(rows.map((x) => at(5, x, 0)))).toBe(true);
      expect(used(rows.map((x) => at(5, x, 4)))).toBe(true);
    }
  });

  it("is dealt where it need not span, and leaves a board of more than one piece", () => {
    for (let i = 0; i < 20; i++) {
      const grid = deal(1, `grown ${i}`, false);
      expect(grid.filter((v) => v === PIECE).length).toBeGreaterThan(1);
      expect(grid.filter((v) => v === HOLE).length).toBeGreaterThan(0);
    }
  });

  it("can be finished: jumps from it leave one piece", () => {
    const seen = new Set<string>();
    const finishes = (g: number[]): boolean => {
      const key = g.join("");
      if (seen.has(key)) return false;
      seen.add(key);
      if (g.filter((v) => v === PIECE).length === 1) return true;
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 5; x++)
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const [ox, oy, tx, ty] = [x + dx, y + dy, x + 2 * dx, y + 2 * dy];
            if (tx < 0 || tx > 4 || ty < 0 || ty > 4) continue;
            const [f, o, t] = [at(5, x, y), at(5, ox, oy), at(5, tx, ty)];
            if (g[f] !== PIECE || g[o] !== PIECE || g[t] !== HOLE) continue;
            const next = [...g];
            [next[f], next[o], next[t]] = [HOLE, HOLE, PIECE];
            if (finishes(next)) return true;
          }
      return false;
    };
    for (let i = 0; i < 20; i++) {
      seen.clear();
      expect(finishes([...deal(1, `finish ${i}`, false)])).toBe(true);
    }
  });
});
