/**
 * A wide domain (`wide: true`), whose values pass what a mask of candidates
 * holds, on the `winding` fixture: the board's values and the marks its
 * ladder reads them on. A 7x7 board numbers 49 squares.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { asDealt, isAnswerOf, newBoard, solveBoard } from "./board.ts";

const W = 7;
const CELLS = W * W;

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
  return newBoard(stepping, W, W, { number });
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
