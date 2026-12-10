/**
 * A planning game's board of cells and its mover, drawn: on the `gliding`
 * fixture, a painter for each kind of square, the token and the splat it
 * becomes where it is lost, its aim arrow, a hint's outline, the win flash,
 * a diff that repaints only what changed, and the text format; on `walking`,
 * a token that travels by a route of its step move.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import * as walking from "../../generated/engine/testing/fixtures/walking/walking.compiled.ts";
import { COL_CURSOR, COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { CELL, mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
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

  it("draws the hint's way as an arrow in the ring's ink, and the player's aim over it", () => {
    // The ball is at (2, 1): the ringed square to its east is the way.
    const ring = { x: 3, y: 1 };
    const [hinted, aimed] = drawn([{ ring }, { ring, aim: 0 }]);
    const arrow = opsOfKind(onSquare(hinted, 2, 1), "polygon");
    expect(arrow).toHaveLength(1);
    expect(arrow[0].hintControl).toBe(true);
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

describe("a token's route", () => {
  const walker = positionParts("walking", walking);
  type Walked = ReturnType<typeof walker.newState>;
  // A wall down the middle from the top, to one square short of the bottom:
  // the man at (0,0) walks to (4,0) by the gap at (2,3), and no shorter way.
  const start = walker.newState(
    walker.decodeParams("5x4"),
    ["uswss", "sswss", "sswss", "sssss"].join(""),
  );
  const across = walker.executeMove(start, { move: "walk", t: 4 });
  const ui = walker.newUi(start);

  /** The square the man is drawn whole on, `at` seconds from `prev` to `state`. */
  function manAt(prev: Walked, state: Walked, at: number, dir = 1): Point | null {
    const ds = walker.newDrawState(prev, TS);
    const frame = (p: Walked | null, s: Walked, animTime: number) => {
      const dr = new RecordingDrawing(walker.colors(DEFAULT_BACKGROUND));
      walker.redraw(dr, ds, { prev: p, state: s, dir, ui, animTime, flash: NO_FLASH });
      return dr.ops;
    };
    frame(null, prev, 0);
    const men = opsOfKind(frame(prev, state, at), "circle").filter(
      (o) => o.fill === COL_CURSOR,
    );
    const half = Math.floor(TS / 2);
    // A tile beside the man's may draw him too, clipped, at the same point.
    const points = new Set(men.map((o) => `${o.cx},${o.cy}`));
    if (points.size !== 1) return null;
    const [{ cx, cy }] = men;
    return (cx - B - half) % TS === 0 && (cy - B - half) % TS === 0
      ? { x: (cx - B - half) / TS, y: (cy - B - half) / TS }
      : null;
  }

  it("goes round a wall by its steps, in the time of the squares it takes", () => {
    const length = walker.animLength?.(start, across, 1, ui) ?? 0;
    // Six steps: three down to the gap and three up, not the four across.
    expect(length).toBeCloseTo(Math.sqrt(6) * 0.1);
    expect(manAt(start, across, length / 2)).toEqual({ x: 2, y: 3 });
    expect(manAt(start, across, length / 6)?.y).toBe(1);
  });

  it("finds it from the step move's moves alone, never the walk's", () => {
    const rules = walking.rules(describedSpace(walking.units, 5, 4), {}, []);
    const steps = rules.moves(start.position, "step");
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every((m) => m.move === "step")).toBe(true);
    expect(rules.moves(start.position).some((m) => m.move === "walk")).toBe(true);
  });

  it("runs an undo back along the same route", () => {
    const length = walker.animLength?.(across, start, -1, ui) ?? 0;
    expect(length).toBeCloseTo(Math.sqrt(6) * 0.1);
    expect(manAt(across, start, length / 2, -1)).toEqual({ x: 2, y: 3 });
  });

  it("walks round behind a crate it pushes, then steps after it", () => {
    // A crate at (2,1), the man at (4,1): pushed east, the man must stand on
    // (1,1) first, so he goes round the crate. No move of the fixture pushes,
    // so the position after the push is built.
    const before = walker.newState(
      walker.decodeParams("5x4"),
      ["sssss", "ssgsu", "sssss", "sssss"].join(""),
    );
    const kind = Int32Array.from(before.position.kind);
    kind[7] = 0;
    kind[8] = 2;
    const man = new Int32Array(new ArrayBuffer(kind.length * 4));
    man[7] = 1;
    const after: Walked = { ...before, position: { ...before.position, kind, man } };
    const length = walker.animLength?.(before, after, 1, ui) ?? 0;
    // Three steps round to (1,1) and one into the crate's square.
    expect(length).toBeCloseTo(Math.sqrt(4) * 0.1);
    expect(manAt(before, after, (length * 3) / 4)).toEqual({ x: 1, y: 1 });
    // Behind it, the crate has not moved yet.
    const ds = walker.newDrawState(before, TS);
    const frame = (p: Walked | null, s: Walked, animTime: number) => {
      const dr = new RecordingDrawing(walker.colors(DEFAULT_BACKGROUND));
      walker.redraw(dr, ds, {
        prev: p,
        state: s,
        dir: 1,
        ui,
        animTime,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    frame(null, before, 0);
    const ops = frame(before, after, (length * 3) / 4);
    const crateOn = (x: number, y: number) =>
      opsOfKind(onSquare(ops, x, y), "polygon").some((o) => paintsWith(o, COL_GEM));
    expect(crateOn(2, 1)).toBe(true);
    expect(
      ops.some((o) => o.op === "clip" && o.x === B + 3 * TS + 1 && o.y === B + TS + 1),
    ).toBe(false);
    // Undone, the man goes back the way he came, round the crate's old
    // square, not the short way round the square it stands on now.
    expect(walker.animLength?.(after, before, -1, ui)).toBeCloseTo(Math.sqrt(4) * 0.1);
  });
});
