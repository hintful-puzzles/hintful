/**
 * Clues at points (`at: point`), the rim's among them, and lines from corner
 * to corner (`paint: falling` and `rising`), on the `leaning` fixture:
 * Slant's rules and the plainest of its techniques. Written as upstream
 * Slant's run letters and digits over the points, each drawn on a disc where
 * its grid lines cross, red where its number breaks and in the hint's color
 * where a step reads it, and printed in its point's place in the board's
 * text.
 */

import { describe, expect, it } from "vitest";
import * as leaning from "../../generated/engine/testing/fixtures/leaning/leaning.compiled.ts";
import { COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  DESC_OUT_OF_RANGE,
  DESC_TOO_SHORT,
  validateDesc,
} from "../contract/desc-error.ts";
import { LEFT_BUTTON, LEFT_RELEASE } from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { type FillBoard, solveBoard, spaceOf } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";

const game = fillGame("leaning", leaning);
type Board = FillBoard<leaning.Dealt>;

const params = (w: number, h = w) => ({ w, h, diff: leaning.TIER.easy });
const board = (w: number, h: number, desc: string): Board =>
  game.newState(params(w, h), desc);
const written = (b: Board): string =>
  encodeDesc(leaning, leaning.deal, spaceOf(leaning, b), b.dealt);

// A 2x2 board: a 1 at the top left point and a 2 at the middle one.
const TWO = "1c2d";

const TS = 48;
const colors = game.colors(DEFAULT_BACKGROUND);
function draw(b: Board, hint?: ReturnType<typeof stepOf>): readonly DrawOp[] {
  const dr = new RecordingDrawing(colors);
  game.redraw(dr, game.newDrawState(b, TS), {
    state: b,
    prev: null,
    dir: 1,
    ui: game.newUi(b),
    animTime: 0,
    flash: NO_FLASH,
    ...(hint === undefined ? {} : { hint }),
  });
  return dr.ops;
}

function stepOf(b: Board) {
  const plan = game.hint?.plan(b);
  if (plan?.ok !== true) throw new Error("no hint");
  return plan.steps[0];
}

/** The discs of a frame, each by the point it sits on and its rim. */
const discs = (ops: readonly DrawOp[], o: number) =>
  ops.flatMap((op) =>
    op.op === "circle" && op.r === TS / 3
      ? [{ x: (op.cx - o) / TS, y: (op.cy - o) / TS, rim: op.outline }]
      : [],
  );

const originOf = (w: number) => (game.computeSize(params(w), TS).w - w * TS) / 2;

describe("a clue at a point in the desc", () => {
  it("reads a digit a point and letters between, over the rim, and writes it back", () => {
    const b = board(2, 2, TWO);
    expect(Array.from(b.dealt.n.at)).toEqual([0, 4]);
    expect(Array.from(b.dealt.n.v)).toEqual([1, 2]);
    expect(written(b)).toBe(TWO);
  });

  it("refuses a number more than the squares at its point, and a short desc", () => {
    // Two lines at a corner of the board, where one square is.
    expect(validateDesc(game, params(2), "2c2d")).toBe(DESC_OUT_OF_RANGE);
    expect(validateDesc(game, params(2), "1c2c")).toBe(DESC_TOO_SHORT);
  });
});

describe("a clue at a point drawn", () => {
  it("draws a disc where each number's grid lines cross, wholly on the canvas", () => {
    const b = board(2, 2, TWO);
    const o = originOf(2);
    expect(o).toBeGreaterThan(TS / 3);
    expect(discs(draw(b), o).map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [1, 1],
    ]);
  });

  it("reddens a number too many lines meet", () => {
    // Two lines meet the corner point of the top left square alone when its
    // diagonal and its neighbors' do: the middle point's 2, over-full.
    const b = board(2, 2, "1c2d");
    const values = Uint8Array.from([1, 2, 2, 1]);
    const over = { ...b, values };
    const rims = discs(draw(over), originOf(2)).map((d) => d.rim);
    expect(rims[1]).toBe(COL_ERROR);
  });

  it("colors the number a hint reads", () => {
    const b = board(2, 2, TWO);
    const step = stepOf(b);
    const rims = discs(draw(b, step), originOf(2)).map((d) => d.rim);
    expect(rims.filter((r) => r === COL_HINT_OUTLINE)).toHaveLength(1);
  });

  it("prints each number in its point's place", () => {
    const lines = String(game.textFormat?.(board(2, 2, TWO))).split("\n");
    expect(lines[0]).toMatch(/^1-/);
    expect(lines[2]).toMatch(/^\+---2/);
  });
});

describe("a line from corner to corner", () => {
  it("goes round falling, rising and empty on a click", () => {
    const b = board(2, 2, TWO);
    const ds = game.newDrawState(b, TS);
    const o = originOf(2);
    const at = { x: o + TS / 2, y: o + TS / 2 };
    let state = b;
    const seen: number[] = [];
    for (let i = 0; i < 3; i++) {
      const ui = game.newUi(state);
      for (const button of [LEFT_BUTTON, LEFT_RELEASE]) {
        const move = game.interpretMove(state, ui, ds, at, button);
        if (move !== null && typeof move === "object" && "set" in move)
          state = game.executeMove(state, move);
      }
      seen.push(state.values[0]);
    }
    expect(seen).toEqual([1, 2, 0]);
  });

  it("is placed by its own key", () => {
    const b = board(2, 2, TWO);
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, TS);
    ui.cursor.visible = true;
    const press = (key: string) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, key.charCodeAt(0));
    expect(press("\\")).toEqual({ set: [0, 1] });
    expect(press("/")).toEqual({ set: [0, 2] });
  });

  it("reddens a loop's lines and no other", () => {
    // The four diagonals round the middle point of a 3x3 board's top left.
    const b = board(3, 3, "p");
    const values = Uint8Array.from([2, 1, 0, 1, 2, 0, 0, 0, 0]);
    const red = draw({ ...b, values }).flatMap((op) =>
      op.op === "polygon" && op.fill === COL_ERROR ? [op] : [],
    );
    expect(red).toHaveLength(4);
  });

  it("finishes a dealt board at its tier", () => {
    const p = params(5);
    const b = game.newState(p, "b01d323b323b2a3c1b33g");
    expect(solveBoard(leaning, b, leaning.TIER.easy).verdict).toBe("solved");
  });
});
