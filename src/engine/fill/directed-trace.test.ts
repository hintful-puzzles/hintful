/**
 * Lines that run one way on a fill board (`play.trace.back`), on the
 * `flowing` fixture: the edits, mistakes, text, arrows and a hint's gesture.
 * The drag's own directed rules are `line-drawing.test.ts`'s.
 */

import { describe, expect, it } from "vitest";
import * as flowing from "../../generated/engine/testing/fixtures/flowing/flowing.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { drag } from "../input/hint-gesture.ts";
import { LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE } from "../input/pointer.ts";
import { walkHint } from "../testing/plan-walk.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { findMistakes } from "./answer.ts";
import { paramSpaceOf, ruledValues } from "./board.ts";
import { applyEdit, type Edit } from "./edit.ts";
import { fillGame } from "./game.ts";
import { traceInput } from "./trace/input.ts";

const FORTH = 1;
const NONE = 2;
const BACK = 3;
const TS = 20;
const ds = { tileSize: TS };

const game = fillGame("flowing", flowing);
const sp = paramSpaceOf(flowing, { w: 3, h: 3 });
const input = traceInput<flowing.Dealt, typeof ds>(flowing, flowing.play, () => 0);
/** A 3 by 3 board whose answer is one run: right along the top row, down the
 * right column, and left along the bottom: squares 0 1 2 5 8 7 6. */
const BOARD = "442002033";
/** Its answer's lines, as `[from, to]`. */
const RUN = [
  [0, 1],
  [1, 2],
  [2, 5],
  [5, 8],
  [8, 7],
  [7, 6],
] as const;

const fresh = () => {
  const board = game.newState({ w: 3, h: 3, diff: 0 }, BOARD);
  return { board, ui: game.newUi(board) };
};
const middle = (c: number) => ({
  x: (c % 3) * TS + TS / 2,
  y: Math.floor(c / 3) * TS + TS / 2,
});

function drive(
  start: ReturnType<typeof fresh>,
  steps: readonly (readonly [number, { x: number; y: number }])[],
) {
  let { board } = start;
  const edits: Edit[] = [];
  for (const [button, p] of steps) {
    const got = input.interpretMove(board, start.ui, ds, p, button);
    if (got !== null && got !== UI_UPDATE) {
      edits.push(got);
      board = applyEdit(flowing, board, got);
    }
  }
  return { board, edits };
}
const stroke = (
  squares: readonly number[],
): (readonly [number, { x: number; y: number }])[] => [
  [LEFT_BUTTON, middle(squares[0])],
  ...squares.slice(1).map((c) => [LEFT_DRAG, middle(c)] as const),
  [LEFT_RELEASE, middle(squares[squares.length - 1])],
];
const at = (values: ArrayLike<number>, a: number, z: number) => values[sp.edgeOf(a, z)];
/** The point on the edge between squares `a` and `z`. */
const between = (a: number, z: number) => ({
  x: (middle(a).x + middle(z).x) / 2,
  y: (middle(a).y + middle(z).y) / 2,
});

describe("a fill board whose lines run one way", () => {
  it("lays each line the way the drag passes it", () => {
    const { board } = drive(fresh(), stroke([0, 1, 4, 3]));
    expect([
      at(board.values, 0, 1),
      at(board.values, 1, 4),
      at(board.values, 4, 3),
    ]).toEqual([FORTH, FORTH, BACK]);
  });

  it("turns a clicked line round, then takes it off", () => {
    const click = [
      [LEFT_BUTTON, between(0, 1)],
      [LEFT_RELEASE, between(0, 1)],
    ] as const;
    const once = drive(fresh(), click);
    expect(at(once.board.values, 0, 1)).toBe(FORTH);
    const twice = drive({ ...fresh(), board: once.board }, click);
    expect(at(twice.board.values, 0, 1)).toBe(BACK);
    const thrice = drive({ ...fresh(), board: twice.board }, click);
    expect(at(thrice.board.values, 0, 1)).toBe(0);
  });

  it("gives no square a second line in", () => {
    const first = drive(fresh(), stroke([0, 1]));
    const second = drive({ ...fresh(), board: first.board }, stroke([2, 1]));
    expect(at(second.board.values, 1, 2)).toBe(0);
  });

  it("calls a line the wrong way round a mistake", () => {
    const { board } = drive(fresh(), stroke([1, 0]));
    expect(findMistakes(flowing, board)).toHaveLength(1);
    const right = drive(fresh(), stroke([0, 1]));
    expect(findMistakes(flowing, right.board)).toHaveLength(0);
  });

  it("solves once every line runs its way, open edges read as none", () => {
    const { board } = drive(fresh(), stroke([0, 1, 2, 5, 8, 7, 6]));
    expect(game.status(board)).toBe("solved");
    for (const [a, z] of RUN) expect(at(board.values, a, z)).not.toBe(NONE);
  });

  it("reads an open edge at a square with a line in and one out as none", () => {
    const { board } = drive(fresh(), stroke([0, 1, 4]));
    const read = ruledValues(flowing, board);
    expect(at(read, 1, 2)).toBe(NONE);
    expect(at(read, 0, 3)).toBe(0);
  });

  it("writes the text copy's arrows the way lines run", () => {
    const { board } = drive(fresh(), stroke([1, 0, 3]));
    const text = game.textFormat?.(board) ?? "";
    expect(text).toContain("<");
    expect(text).toContain(" v ");
  });

  it("is played out by its hint", () => {
    const walked = walkHint(game, fresh().board, {
      asks: 20,
      planned: (steps) => expect(steps.length).toBeGreaterThan(0),
    });
    expect(walked.solved).toBe(true);
  });

  it("drags a hint's line from the square it leaves", () => {
    const gesture = input.gesture(fresh().board, ds, {
      set: [sp.edgeOf(0, 1), BACK],
    });
    expect(gesture).toEqual([drag(middle(1), middle(0))]);
  });

  it("draws an arrow a line and rings a run's first square", () => {
    const run = renderScenario({
      game,
      id: `3x3:${BOARD}`,
      moves: [drive(fresh(), stroke([0, 1, 2])).edits[0]],
    });
    const { ops } = run.recording;
    // Two arrows, each drawn from both of its squares, and one ring, the
    // outer of its two circles in the arrows' ink.
    expect(ops.filter((o) => o.op === "polygon")).toHaveLength(4);
    expect(ops.filter((o) => o.op === "circle")).not.toHaveLength(0);
    // Each head's tip is its right-hand point, as both lines run rightward.
    for (const o of ops)
      if (o.op === "polygon") {
        const [tip, ...base] = o.points.map(([x]) => x);
        expect(tip).toBeGreaterThan(Math.max(...base));
      }
  });

  it("counts no cross as a line into or out of a square", () => {
    const rings = (...set: number[][]) =>
      renderScenario({
        game,
        id: `3x3:${BOARD}`,
        moves: set.map((s) => ({ set: s })),
      }).recording.ops.filter((o) => o.op === "circle").length;
    const run = [sp.edgeOf(0, 1), FORTH];
    const cross = [sp.edgeOf(0, 3), NONE];
    expect(rings(cross)).toBe(rings());
    expect(rings(run, cross)).toBe(rings(run));
  });
});
