/**
 * Paths laid at random: many filling a grid, each long enough to be worth
 * finding and touching itself nowhere, or one through every square.
 */

import { describe, expect, it } from "vitest";
import { edgeBetween, squareEdges } from "../board/square-edges.ts";
import { randomNew } from "../random/index.ts";
import { boring, layLine, layPaths, MIN_PATH_LENGTH } from "./paths.ts";

const g = squareEdges(6, 5);
const beside = (a: number, b: number): boolean => edgeBetween(g, a, b) >= 0;

describe("paths filling a grid", () => {
  it("hold each square once, each long enough and no straight line", () => {
    let boards = 0;
    for (let seed = 0; seed < 50; seed++) {
      const paths = layPaths(g, randomNew(`paths ${seed}`));
      if (paths === null) continue;
      boards++;
      expect(paths.flat().sort((a, b) => a - b)).toEqual([...Array(g.cells).keys()]);
      for (const path of paths) {
        expect(path.length).toBeGreaterThanOrEqual(MIN_PATH_LENGTH);
        expect(boring(g, path)).toBe(false);
        path.forEach((i, k) => {
          // Each square is beside the one before, and no other of its path.
          if (k > 0) expect(beside(path[k - 1], i)).toBe(true);
          path.forEach((j, m) => {
            if (Math.abs(k - m) > 1) expect(beside(i, j)).toBe(false);
          });
        });
      }
    }
    expect(boards).toBeGreaterThan(30);
  });

  it("calls a straight line past three squares boring", () => {
    expect(boring(g, [0, 1, 2])).toBe(false);
    expect(boring(g, [0, 1, 2, 3])).toBe(true);
    expect(boring(g, [0, 6, 12, 18])).toBe(true);
    expect(boring(g, [0, 1, 2, 8])).toBe(false);
  });
});

describe("one path through every square", () => {
  it("takes each once, each beside the one before, and is shaken", () => {
    const snake = [0, 1, 2, 3, 4, 5, 11];
    let shaken = 0;
    for (let seed = 0; seed < 20; seed++) {
      const line = layLine(g, randomNew(`line ${seed}`));
      expect([...line].sort((a, b) => a - b)).toEqual([...Array(g.cells).keys()]);
      for (let k = 1; k < line.length; k++)
        expect(beside(line[k - 1], line[k])).toBe(true);
      if (snake.some((i, k) => line[k] !== i)) shaken++;
    }
    expect(shaken).toBeGreaterThan(15);
  });
});
