/**
 * A planning game's board of cells and its mover, drawn: on the `gliding`
 * fixture, a painter for each kind of square, the token and the splat it
 * becomes where it is lost, its aim arrow, a hint's outline, the win flash,
 * a diff that repaints only what changed, and the text format.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import { COL_CURSOR, COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { CELL, mark, phrase, unshaped } from "../contract/hint-words.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { COL_AIM, COL_GEM, COL_WALL } from "./cells-draw.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";

const game = positionParts("gliding", gliding);
const TS = 32;
const B = border(TS);
const params = game.decodeParams("5x4");
/** A floor, a gem, a mine, a stop square and a wall along the top; walls
 * below on the left that touch; the ball at (2, 1). */
const KINDS = "bgmswwwbbwwwbbbbbbbb";
/** A board of `desc` with the ball moved to cell `c`: a desc starts the ball on
 * a stop square, and a game is played to the rest. */
const ballAt = (desc: string, c: number): ReturnType<typeof game.newState> => {
  const s = game.newState(params, desc);
  const ball = new Int32Array(new ArrayBuffer(s.position.ball.length * 4));
  ball[c] = 1;
  return { ...s, position: { ...s.position, ball } };
};
const made = ballAt(KINDS.replace("s", "S"), 7);
/** The same board with the ball on the mine. */
const dead = ballAt(KINDS.replace("s", "S"), 2);

type State = typeof made;

interface Shown {
  readonly state?: State;
  readonly aim?: number;
  readonly outline?: { readonly x: number; readonly y: number };
  /** The square the hint rings: the ball's way is toward it. */
  readonly ring?: { readonly x: number; readonly y: number };
  readonly flash?: Flash;
}

/** The frames of the fixture, drawing each `Shown` in turn on one draw state,
 * and the ops each frame drew. */
function drawn(frames: readonly Shown[]): DrawOp[][] {
  const ds = game.newDrawState(made, TS);
  return frames.map((shown) => {
    const state = shown.state ?? made;
    const ui = game.newUi(state);
    ui.aim = shown.aim ?? null;
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev: null,
      state,
      dir: 1,
      ui,
      animTime: 0,
      flash: shown.flash ?? NO_FLASH,
      ...(shown.outline === undefined && shown.ring === undefined
        ? {}
        : {
            hint: {
              move: { move: "slide", b: 7, n: 8 },
              rung: "test",
              explanation: "test",
              words: unshaped(
                shown.ring === undefined
                  ? phrase`${mark.as("outline", CELL, [shown.outline ?? shown.ring ?? { x: 0, y: 0 }], "the gem")}.`
                  : phrase`${mark.as("ring", CELL, [shown.ring], "the way")}.`,
                "callout",
              ),
            },
          }),
    });
    return dr.ops;
  });
}

/** The ops that painted the square at `x`, `y`: those inside its clip. */
function onSquare(ops: readonly DrawOp[], x: number, y: number): DrawOp[] {
  const at = { x: B + x * TS, y: B + y * TS };
  const inside = (o: DrawOp): boolean => {
    if (o.op === "rect") return o.x >= at.x && o.x <= at.x + TS && o.y >= at.y;
    if (o.op === "polygon" || o.op === "circle") return true;
    return false;
  };
  const clips = opsOfKind(ops, "clip");
  const i = ops.findIndex(
    (o) => o.op === "clip" && o.x === at.x + 1 && o.y === at.y + 1,
  );
  expect(clips.length).toBeGreaterThan(0);
  const end = ops.findIndex((o, j) => j > i && o.op === "unclip");
  return ops.slice(i + 1, end).filter(inside);
}

describe("a board of cells", () => {
  const [first] = drawn([{}]);

  it("draws a gem as a diamond, and a wall as a flat block", () => {
    expect(opsOfKind(onSquare(first, 1, 0), "polygon")).toHaveLength(1);
    expect(paintsWith(onSquare(first, 1, 0).at(-1) as DrawOp, COL_GEM)).toBe(true);
    expect(onSquare(first, 4, 0).some((o) => paintsWith(o, COL_WALL))).toBe(true);
    // Floor is nothing but its surface.
    expect(onSquare(first, 0, 0)).toHaveLength(1);
  });

  it("draws a mine and a stop square as circles, and the ball on its square", () => {
    expect(opsOfKind(onSquare(first, 2, 0), "circle").length).toBeGreaterThan(0);
    expect(opsOfKind(onSquare(first, 3, 0), "circle")).toHaveLength(1);
    const ball = opsOfKind(onSquare(first, 2, 1), "circle");
    expect(ball).toHaveLength(1);
    expect(ball[0].fill).toBe(COL_CURSOR);
  });

  it("joins the walls that touch, and no more", () => {
    // (0,1) and (1,1) are walls: the second runs its block over the line
    // between them, a wall beside floor does not.
    const lines = (x: number, y: number) =>
      opsOfKind(first, "rect").filter(
        (o) =>
          o.w === 1 && o.x === B + x * TS && o.y === B + y * TS + 1 && o.h === TS - 1,
      );
    expect(lines(1, 1)).toHaveLength(1);
    expect(lines(4, 1)).toHaveLength(0);
  });

  it("turns the ball to a splat on a mine, and hides the mine", () => {
    const [lost] = drawn([{ state: dead }]);
    const square = onSquare(lost, 2, 0);
    expect(opsOfKind(square, "circle")).toHaveLength(0);
    const splat = opsOfKind(square, "polygon");
    expect(splat).toHaveLength(1);
    expect(splat[0].fill).toBe(COL_ERROR);
    expect(splat[0].points).toHaveLength(16);
  });

  it("draws the aim arrow out of the ball while a swipe is held", () => {
    const [aimed] = drawn([{ aim: 2 }]);
    const arrow = opsOfKind(onSquare(aimed, 2, 1), "polygon");
    expect(arrow).toHaveLength(1);
    expect(arrow[0].fill).toBe(COL_AIM);
    // East: every point is at or to the right of the ball's middle.
    const middle = B + 2 * TS + TS / 2;
    expect(arrow[0].points.every(([px]) => px >= middle - 4)).toBe(true);
  });

  it("draws the hint's way as an arrow in the hint's ink, and the player's aim over it", () => {
    // The ball is at (2, 1): the ringed square to its east is the way.
    const ring = { x: 3, y: 1 };
    const [hinted, aimed] = drawn([{ ring }, { ring, aim: 0 }]);
    const arrow = opsOfKind(onSquare(hinted, 2, 1), "polygon");
    expect(arrow).toHaveLength(1);
    expect(arrow[0].fill).toBe(COL_HINT_OUTLINE);
    // Level with the ball's middle and out to its right.
    const [mx, my] = [B + 2 * TS + TS / 2, B + TS + TS / 2];
    expect(arrow[0].points.every(([, py]) => Math.abs(py - my) <= 6)).toBe(true);
    expect(Math.max(...arrow[0].points.map(([px]) => px))).toBeGreaterThan(mx + 8);
    expect(opsOfKind(onSquare(aimed, 2, 1), "polygon")[0].fill).toBe(COL_AIM);
    // Nothing is drawn on the square it rings.
    expect(opsOfKind(onSquare(hinted, 3, 1), "polygon")).toHaveLength(0);
  });

  it("outlines the square a hint names, on its edge", () => {
    const [hinted] = drawn([{ outline: { x: 1, y: 0 } }]);
    expect(onSquare(hinted, 1, 0).some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(
      true,
    );
    expect(onSquare(hinted, 0, 0).some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(
      false,
    );
  });

  it("lights the floor in the win flash, and leaves a wall as it was", () => {
    const flash: Flash = { time: 0.1, winning: true, win: () => WIN_BODY };
    const [first2, lit] = drawn([{}, { flash }]);
    expect(first2.length).toBeGreaterThan(0);
    // The floor squares repaint; the five walls (and the grid) do not.
    const repainted = opsOfKind(lit, "clip").length;
    expect(repainted).toBe(20 - 6);
    const none: Flash = { time: 0.1, winning: true, win: () => WIN_NONE };
    expect(drawn([{ flash }, { flash: none }])[1]).not.toEqual([]);
  });

  it("repaints only the two squares a slide of the ball changes", () => {
    const ds = game.newDrawState(made, TS);
    const paint = (state: State) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, ds, {
        prev: null,
        state,
        dir: 1,
        ui: game.newUi(state),
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    paint(made);
    expect(paint(made)).toEqual([]);
    // South from (2,1): over (2,2), (2,3) to the edge.
    const next = game.executeMove(made, { move: "slide", b: 7, n: 12 });
    expect(opsOfKind(paint(next), "clip")).toHaveLength(2);
  });

  it("is a character to a square as text", () => {
    expect(game.textFormat(made)).toBe([".*xo#", "##@.#", "##...", "....."].join("\n"));
    expect(game.textFormat(dead)).toBe([".*!o#", "##..#", "##...", "....."].join("\n"));
  });
});

describe("a token's travel", () => {
  // A row of floor along the bottom with a gem at (1,3) and (3,3); the ball
  // at its west end slides east to the wall's edge.
  const row = ballAt("Swwwwwwwwwwwwwwbgbgb", 15);
  const slid = game.executeMove(row, { move: "slide", b: 15, n: 16 });
  const ui = game.newUi(row);

  /** The ops of the frame `at` seconds into the slide. */
  function midway(at: number, reverse = false): DrawOp[] {
    const ds = game.newDrawState(row, TS);
    const frame = (prev: State | null, state: State, animTime: number) => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, ds, {
        prev,
        state,
        dir: reverse ? -1 : 1,
        ui,
        animTime,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    frame(null, reverse ? slid : row, 0);
    return reverse ? frame(slid, row, at) : frame(row, slid, at);
  }

  it("takes the root of the squares it crosses to show", () => {
    expect(game.animLength?.(row, slid, 1, ui)).toBeCloseTo(0.2);
    expect(game.animLength?.(row, slid, 1, { ...ui, settled: true })).toBe(0);
  });

  const ballsOn = (ops: readonly DrawOp[], x: number, y: number) =>
    opsOfKind(onSquare(ops, x, y), "circle").filter((o) => o.fill === COL_CURSOR);
  const gemOn = (ops: readonly DrawOp[], x: number, y: number) =>
    opsOfKind(onSquare(ops, x, y), "polygon").some((o) => paintsWith(o, COL_GEM));
  const painted = (ops: readonly DrawOp[], x: number, y: number) =>
    ops.some(
      (o) => o.op === "clip" && o.x === B + x * TS + 1 && o.y === B + y * TS + 1,
    );

  it("moves the ball between its squares, and repaints those it overlaps", () => {
    // Half way along the 4 squares the ball is on (2,3), whole.
    const ops = midway(0.1);
    expect(ballsOn(ops, 2, 3)).toHaveLength(1);
    expect(ballsOn(ops, 2, 3)[0].cx).toBe(B + 2 * TS + Math.floor(TS / 2));
    expect(painted(ops, 4, 3)).toBe(false);
    // An eighth on, it is shared between two squares.
    const between = midway(0.0125);
    expect(ballsOn(between, 0, 3)).toHaveLength(1);
    expect(ballsOn(between, 1, 3)).toHaveLength(1);
    expect(painted(between, 2, 3)).toBe(false);
  });

  it("leaves no ball on the square it left", () => {
    expect(ballsOn(midway(0.1), 0, 3)).toHaveLength(0);
    expect(painted(midway(0.1), 0, 3)).toBe(true);
  });

  it("keeps a gem until the ball reaches it, then takes it", () => {
    // Ball on (2,3): the near gem has gone, the far one has not changed.
    const ops = midway(0.1);
    expect(painted(ops, 1, 3)).toBe(true);
    expect(gemOn(ops, 1, 3)).toBe(false);
    expect(painted(ops, 3, 3)).toBe(false);
    // Short of the near gem it is untouched.
    expect(painted(midway(0.0125), 1, 3) && gemOn(midway(0.0125), 1, 3)).toBe(true);
  });

  it("runs an undo the other way, the gems returning as the ball leaves them", () => {
    // Undo: the ball goes from (4,3) back, the far gem returns first.
    const ops = midway(0.1, true);
    expect(ballsOn(ops, 2, 3)).toHaveLength(1);
    expect(gemOn(ops, 3, 3)).toBe(true);
    expect(painted(ops, 1, 3)).toBe(false);
  });
});
