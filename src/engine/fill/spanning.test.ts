/**
 * A board of spans (`play.spans`) on the `spanning` fixture: the lines between
 * its islands, a count drawn read as a floor and a limit as a ceiling, an
 * island marked done locking its lines, and the answer check, Solve and the
 * mistake check over them.
 */

import { describe, expect, it } from "vitest";
import * as spanning from "../../generated/engine/testing/fixtures/spanning/spanning.compiled.ts";
import { clueList } from "../solve/describe-runtime.ts";
import { clearMistakes, findMistakes, rulesOf, solve, status } from "./answer.ts";
import { type FillBoard, marksOf, newBoard, ruledValues, solveBoard } from "./board.ts";
import { applyDone } from "./done.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { spanReading, spansOf } from "./spans.ts";
import { revealSpan } from "./spans-answer.ts";

/** A 3x3 board with islands at `cells` numbered `numbers`. */
const boardOf = (cells: readonly number[], numbers: readonly number[]) =>
  newBoard(spanning, 3, 3, {
    number: clueList([...cells], [...numbers], 9),
    maxb: 2,
  });
type Board = ReturnType<typeof boardOf>;

/** Islands at the corners, one answer: two lines along the top and the left,
 * one along the right and the bottom. */
const corners = () => boardOf([0, 2, 6, 8], [4, 3, 3, 2]);
const TOP = [0, 2] as const;
const LEFT = [0, 6] as const;
const RIGHT = [2, 8] as const;
const BOTTOM = [6, 8] as const;

/** The edges of the line from square `a` to square `b`. */
const lineOf = (board: Board, [a, b]: readonly [number, number]): number[] => {
  const span = spansOf(spanning, board).list.find((s) => s.a === a && s.b === b);
  if (span === undefined) throw new Error(`no line ${a}-${b}`);
  return [...span.edges];
};
const onLine = (board: Board, line: readonly [number, number], v: number): number[] =>
  lineOf(board, line).flatMap((e) => [e, v]);
/** `board` with `n` lines drawn along each of `lines`. */
const draw = (
  board: Board,
  ...lines: (readonly [readonly [number, number], number])[]
): Board =>
  applyEdit(spanning, board, {
    set: lines.flatMap(([line, n]) => onLine(board, line, n + 1)),
  });
/** `board` with line `line` limited to `n`. */
const limit = (board: Board, line: readonly [number, number], n: number): Board =>
  applyEdit(spanning, board, { limit: onLine(board, line, n + 1) });
const markDone = (board: Board, k: number): Board =>
  applyDone(board, { type: "done", kind: "number", k });
const answered = (board: Board): Board =>
  draw(board, [TOP, 2], [LEFT, 2], [RIGHT, 1], [BOTTOM, 1]);
const reading = { blank: 1 } as Parameters<typeof status>[1];
const lines = (values: ArrayLike<number>, board: Board) =>
  [TOP, LEFT, RIGHT, BOTTOM].map((l) => values[lineOf(board, l)[0]]);

describe("a fill board of spans", () => {
  it("joins two islands a square apart, and none side by side", () => {
    expect(spansOf(spanning, corners()).list.map((s) => [s.a, s.b])).toEqual([
      [0, 2],
      [0, 6],
      [2, 8],
      [6, 8],
    ]);
    expect(spansOf(spanning, boardOf([0, 1, 7], [1, 2, 1])).list).toMatchObject([
      { a: 1, b: 7 },
    ]);
  });

  it("reads a count drawn as a floor, which the ladder goes on from", () => {
    const board = draw(corners(), [TOP, 1]);
    const [top] = lineOf(board, TOP);
    const { marks } = marksOf(spanning, board);
    expect(marks.grid[top]).toBe(0);
    expect(marks.cands[top]).toBe((1 << 2) | (1 << 3));
    const solved = solveBoard(spanning, board, 1);
    expect(solved.verdict).toBe("solved");
    expect(lines(solved.values, board)).toEqual([3, 3, 2, 2]);
  });

  it("reads a limit as a ceiling", () => {
    const board = limit(corners(), TOP, 1);
    expect(marksOf(spanning, board).marks.cands[lineOf(board, TOP)[0]]).toBe(
      (1 << 1) | (1 << 2),
    );
    expect(solveBoard(spanning, board, 1).verdict).toBe("impossible");
  });

  it("is solved by its drawn counts, a line not drawn read as none", () => {
    expect(status(spanning, reading, draw(corners(), [TOP, 2]))).toBe("ongoing");
    expect(status(spanning, reading, answered(corners()))).toBe("solved");
  });

  it("flags a line over the answer or a limit under it, never one short", () => {
    const short = draw(corners(), [TOP, 1], [RIGHT, 1]);
    expect(findMistakes(spanning, short)).toEqual([]);
    const over = draw(corners(), [RIGHT, 2]);
    expect(findMistakes(spanning, over)).toEqual(
      lineOf(over, RIGHT).map((cell) => ({ cell, kind: "value" })),
    );
    const under = limit(corners(), LEFT, 1);
    expect(findMistakes(spanning, under).map((m) => m.cell)).toEqual(
      lineOf(under, LEFT),
    );
  });

  it("flags an island marked done short of its number, and unmarks it", () => {
    const board = markDone(draw(corners(), [TOP, 2], [RIGHT, 2]), 0);
    expect(findMistakes(spanning, board)).toContainEqual({
      cell: 0,
      kind: "done",
    });
    const cleared = clearMistakes(spanning, board, findMistakes(spanning, board));
    // Emptying the right line leaves the island at the top right as it is, and
    // the one marked done still short.
    expect(cleared).toEqual([
      { set: lineOf(board, RIGHT).flatMap((e) => [e, 0]) },
      { type: "done", kind: "number", k: 0 },
    ]);
  });

  it("unmarks an island a cleared line leaves short", () => {
    // The bottom right island is full with two lines up, one over the answer.
    const board = markDone(draw(corners(), [RIGHT, 2]), 3);
    const cleared = clearMistakes(spanning, board, findMistakes(spanning, board));
    expect(cleared).toContainEqual({ type: "done", kind: "number", k: 3 });
  });

  it("solves over the player's lines and limits", () => {
    const board = limit(draw(corners(), [RIGHT, 2]), TOP, 1);
    const got = solve(spanning, corners(), board);
    if (!got.ok) throw new Error(got.error);
    const after = applyEdit(spanning, board, got.move as Edit);
    expect(status(spanning, reading, after)).toBe("solved");
    expect([...(after.limits ?? [])].every((v) => v === 0)).toBe(true);
  });

  it("reveals a whole line", () => {
    const board = draw(corners(), [TOP, 2]);
    const move = revealSpan(spanning, board, answered(corners()));
    expect(move).toEqual({ set: onLine(board, LEFT, 3) });
  });

  it("shuts a line across a line drawn, and at an island marked done", () => {
    const rules = rulesOf(spanning);
    const cross = boardOf([1, 3, 5, 7], [2, 2, 2, 2]);
    const down = lineOf(cross, [1, 7]);
    const along = lineOf(cross, [3, 5]);
    const read = (b: FillBoard<spanning.Dealt>) => ruledValues(spanning, b);
    expect(read(cross)[along[0]]).toBe(0);
    const drawn = draw(cross, [[1, 7], 1]);
    expect(read(drawn)[along[0]]).toBe(1);
    expect(read(drawn)[down[0]]).toBe(0);
    // Neither island across can reach its number, so no group joins them.
    expect(rules.violations(drawn, read(drawn)).map((v) => [v.rule, v.clue])).toEqual([
      ["joined", -1],
      ["clue.number", 1],
      ["clue.number", 2],
    ]);
    const done = markDone(draw(corners(), [TOP, 1]), 0);
    expect(lines(read(done), done)).toEqual([2, 1, 0, 0]);
  });

  it("narrows a line to what its two islands still need", () => {
    // The bottom left island needs one more line once the left has two.
    const board = draw(corners(), [LEFT, 2]);
    const { cands } = spanReading(spanning, board);
    expect(cands[lineOf(board, BOTTOM)[0]]).toBe((1 << 1) | (1 << 2));
    expect(cands[lineOf(board, TOP)[0]]).toBe((1 << 1) | (1 << 2) | (1 << 3));
  });
});
