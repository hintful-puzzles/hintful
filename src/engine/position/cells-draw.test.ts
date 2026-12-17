/**
 * A planning game's board of cells and its mover, drawn: on the `gliding`
 * fixture, a painter for each kind of square, the token and the splat it
 * becomes where it is lost, its aim arrow, a hint's outline, the win flash,
 * a diff that repaints only what changed, and the text format; on `walking`,
 * a token that travels by a route of its step move.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import * as pushing from "../../generated/engine/testing/fixtures/pushing/pushing.compiled.ts";
import * as walking from "../../generated/engine/testing/fixtures/walking/walking.compiled.ts";
import { COL_CURSOR, COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { markedDeadEnd } from "../contract/hint-refusal.ts";
import { CELL, JOURNEY, mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import { beginDrag, LEFT_BUTTON as PRESS } from "../input/pointer.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { COL_AIM, COL_BARREL, COL_FLOOR, COL_GEM, COL_WALL } from "./cells-draw.ts";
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
  /** The square a dead end's words outline, shown with no hint. */
  readonly deadEnd?: { readonly x: number; readonly y: number };
  readonly flash?: Flash;
}

/** The frames of the fixture, drawing each `Shown` in turn on one draw state,
 * and the ops each frame drew. */
function drawn(frames: readonly Shown[]): DrawOp[][] {
  const ds = game.newDrawState(made, TS);
  return frames.map((shown) => {
    const state = shown.state ?? made;
    const ui = game.newUi(state);
    ui.aim =
      shown.aim === undefined
        ? null
        : beginDrag({ octant: shown.aim }, { x: 0, y: 0 }, PRESS);
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev: null,
      state,
      dir: 1,
      ui,
      animTime: 0,
      flash: shown.flash ?? NO_FLASH,
      ...(shown.deadEnd === undefined
        ? {}
        : {
            deadEnd: markedDeadEnd(
              phrase`${mark.as("outline", CELL, [shown.deadEnd], "the gem")} is lost. Undo.`,
            ),
          }),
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
    // Not the grid lines on its left and top, which every square draws.
    if (o.op === "rect")
      return o.x > at.x && o.x <= at.x + TS && o.y > at.y && o.w > 1 && o.h > 1;
    if (o.op === "polygon" || o.op === "circle") return true;
    return false;
  };
  const clips = opsOfKind(ops, "clip");
  const i = ops.findIndex((o) => o.op === "clip" && o.x === at.x && o.y === at.y);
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
          o.w === 1 &&
          o.x === B + x * TS &&
          o.y === B + y * TS + 1 &&
          o.h === TS - 1 &&
          paintsWith(o, COL_WALL),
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

  it("outlines the square a dead end's words name, with no hint shown", () => {
    const [refused] = drawn([{ deadEnd: { x: 1, y: 0 } }]);
    expect(onSquare(refused, 1, 0).some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(
      true,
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
    ops.some((o) => o.op === "clip" && o.x === B + x * TS && o.y === B + y * TS);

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

  it("changes a square off the route as the man arrives, not as he sets out", () => {
    // A target appears at (4,3), which the walk to (4,0) never crosses.
    const goal = Int32Array.from(across.position.goal);
    goal[19] = 1;
    const marked: Walked = { ...across, position: { ...across.position, goal } };
    const length = walker.animLength?.(start, marked, 1, ui) ?? 0;
    const ds = walker.newDrawState(start, TS);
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
    frame(null, start, 0);
    const ops = frame(start, marked, length / 2);
    expect(
      ops.some((o) => o.op === "clip" && o.x === B + 4 * TS && o.y === B + 3 * TS),
    ).toBe(false);
    const end = frame(start, marked, length);
    expect(onSquare(end, 4, 3).some((o) => paintsWith(o, COL_GEM))).toBe(true);
  });

  it("runs an undo back along the same route", () => {
    const length = walker.animLength?.(across, start, -1, ui) ?? 0;
    expect(length).toBeCloseTo(Math.sqrt(6) * 0.1);
    expect(manAt(across, start, length / 2, -1)).toEqual({ x: 2, y: 3 });
  });

  describe("pushing a crate", () => {
    // A crate lettered B at (2,1), the man at (4,1): pushed east, the man must
    // stand on (1,1) first, so he goes round the crate. No move of the
    // fixture pushes, so the position after the push is built.
    const before = walker.newState(
      walker.decodeParams("5x4"),
      ["sssss", "ssBsu", "sssss", "sssss"].join(""),
    );
    const moved = (layer: Int32Array, value: number) => {
      const out = Int32Array.from(layer);
      out[7] = 0;
      out[8] = value;
      return out;
    };
    const man = new Int32Array(new ArrayBuffer(before.position.man.length * 4));
    man[7] = 1;
    const after: Walked = {
      ...before,
      position: {
        ...before.position,
        crate: moved(before.position.crate, 1),
        tag: moved(before.position.tag, 2),
        man,
      },
    };
    const length = walker.animLength?.(before, after, 1, ui) ?? 0;

    /** The ops of the frame `at` seconds from `prev` to `state`. */
    const frameAt = (prev: Walked, state: Walked, at: number, dir = 1) => {
      const ds = walker.newDrawState(prev, TS);
      const frame = (p: Walked | null, s: Walked, animTime: number) => {
        const dr = new RecordingDrawing(walker.colors(DEFAULT_BACKGROUND));
        walker.redraw(dr, ds, {
          prev: p,
          state: s,
          dir,
          ui,
          animTime,
          flash: NO_FLASH,
        });
        return dr.ops;
      };
      frame(null, prev, 0);
      return frame(prev, state, at);
    };
    /** The middles of the crates square `x`, `y` draws, in squares. */
    const cratesOn = (ops: readonly DrawOp[], x: number, y: number) =>
      opsOfKind(onSquare(ops, x, y), "polygon")
        .filter((o) => o.fill === COL_BARREL)
        .map((o) => {
          const xs = o.points.map(([px]) => px);
          const ys = o.points.map(([, py]) => py);
          const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
          return {
            x: (mid(xs) - B - TS / 2) / TS,
            y: (mid(ys) - B - TS / 2) / TS,
          };
        });

    it("walks round behind it, then steps after it", () => {
      // Three steps round to (1,1) and one into the crate's square.
      expect(length).toBeCloseTo(Math.sqrt(4) * 0.1);
      expect(manAt(before, after, (length * 3) / 4)).toEqual({ x: 1, y: 1 });
      // Undone, the man goes back the way he came, round the crate's old
      // square, not the short way round the square it stands on now.
      expect(walker.animLength?.(after, before, -1, ui)).toBeCloseTo(
        Math.sqrt(4) * 0.1,
      );
    });

    it("leaves the crate where it was until the man reaches it", () => {
      // Short of the square behind it, at 2.8 steps of 4.
      const ops = frameAt(before, after, length * 0.7);
      expect(cratesOn(ops, 2, 1)).toHaveLength(1);
      expect(cratesOn(ops, 2, 1)[0].x).toBeCloseTo(2, 1);
      // The square it goes to is not repainted yet.
      expect(
        ops.some((o) => o.op === "clip" && o.x === B + 3 * TS && o.y === B + TS),
      ).toBe(false);
    });

    it("slides the crate ahead of the man over his last step, its letter with it", () => {
      // Half way through the last step the crate is half way along its push,
      // drawn by both squares it overlaps, and the man half a square behind.
      const ops = frameAt(before, after, (length * 7) / 8);
      expect(cratesOn(ops, 2, 1).map((p) => p.x)).toEqual([expect.closeTo(2.5, 1)]);
      expect(cratesOn(ops, 3, 1).map((p) => p.x)).toEqual([expect.closeTo(2.5, 1)]);
      expect(opsOfKind(ops, "text").some((o) => o.text === "B")).toBe(true);
      // The grid line between the two squares is the right one's, drawn
      // under the crate, so it does not cut through it.
      const right = ops.slice(
        ops.findIndex((o) => o.op === "clip" && o.x === B + 3 * TS && o.y === B + TS),
      );
      const line = right.findIndex(
        (o) => o.op === "rect" && o.x === B + 3 * TS && o.w === 1,
      );
      const crate = right.findIndex((o) => o.op === "polygon" && o.fill === COL_BARREL);
      expect(line).toBeGreaterThan(0);
      expect(crate).toBeGreaterThan(line);
    });

    it("changes at once where no route explains the move", () => {
      // The crate is gone and nothing beyond it changed, as when a deep pit
      // takes it: no push is read, and no step reaches its square.
      const gone = (layer: Int32Array) => {
        const out = Int32Array.from(layer);
        out[7] = 0;
        return out;
      };
      const taken: Walked = {
        ...before,
        position: {
          ...before.position,
          crate: gone(before.position.crate),
          tag: gone(before.position.tag),
          man,
        },
      };
      expect(walker.animLength?.(before, taken, 1, ui)).toBe(0);
    });

    it("slides it back over the man's first step of an undo", () => {
      const back = walker.animLength?.(after, before, -1, ui) ?? 0;
      const ops = frameAt(after, before, back / 8, -1);
      expect(cratesOn(ops, 3, 1).map((p) => p.x)).toEqual([expect.closeTo(2.5, 1)]);
      // The crate is not also standing on either square.
      expect(cratesOn(ops, 2, 1)).toHaveLength(1);
    });
  });
});

describe("cells in layers", () => {
  const walker = positionParts("walking", walking);
  // A pit at (0,0), a target at (1,0), a crate lettered C at (2,0), a crate
  // on a target at (3,0), a wall at (4,0); the man at (0,1).
  const state = walker.newState(
    walker.decodeParams("5x4"),
    ["ptCfw", "ussss", "sssss", "sssss"].join(""),
  );
  const ops = (() => {
    const ds = walker.newDrawState(state, TS);
    const dr = new RecordingDrawing(walker.colors(DEFAULT_BACKGROUND));
    walker.redraw(dr, ds, {
      prev: null,
      state,
      dir: 1,
      ui: walker.newUi(state),
      animTime: 0,
      flash: NO_FLASH,
    });
    return dr.ops;
  })();

  it("paints each layer over the one below it", () => {
    // The target's ring, then the crate on it.
    const onTarget = onSquare(ops, 3, 0);
    const ring = onTarget.findIndex((o) => paintsWith(o, COL_GEM));
    const crate = onTarget.findIndex(
      (o) => o.op === "polygon" && o.fill === COL_BARREL,
    );
    expect(ring).toBeGreaterThanOrEqual(0);
    expect(crate).toBeGreaterThan(ring);
    // An empty target is the same ring, with nothing on it: a disc of the
    // goal's hue, and the floor in the middle of it.
    const empty = opsOfKind(onSquare(ops, 1, 0), "circle");
    expect(empty.map((o) => o.fill)).toEqual([COL_GEM, COL_FLOOR]);
    expect(onSquare(ops, 1, 0).some((o) => paintsWith(o, COL_BARREL))).toBe(false);
    // A pit is a disc, not the target's hue.
    expect(opsOfKind(onSquare(ops, 0, 0), "circle")).toHaveLength(1);
    expect(onSquare(ops, 0, 0).some((o) => paintsWith(o, COL_GEM))).toBe(false);
  });

  it("writes a crate's letter on it, and none on a crate without one", () => {
    expect(opsOfKind(ops, "text").map((o) => o.text)).toEqual(["C"]);
  });

  it("is the top layer's character to a square as text", () => {
    expect(walker.textFormat(state)?.split("\n")[0]).toBe("_+C$#");
    expect(walker.textFormat(state)?.split("\n")[1]).toBe("@....");
  });
});

describe("a push's marks", () => {
  const pusher = positionParts("pushing", pushing);
  // A crate at (1,1) pushed right onto (2,1), its other push down onto
  // (1,2) striped; an arrow for a push of the crate at (3,3) up onto (3,2);
  // a goal outlined at (4,1). The man at (0,1).
  const state = pusher.newState(
    pusher.decodeParams("6x5"),
    ["ssssss", "ubssts", "ssssss", "sssbss", "ssssss"].join(""),
  );
  const at = (x: number, y: number) => ({ x, y });
  const words = unshaped(
    phrase`${mark.as("ring", JOURNEY, [{ from: at(1, 1), to: at(2, 1) }], "this crate")}, ${mark.as("stripes", JOURNEY, [{ from: at(1, 1), to: at(1, 2) }], "the striped push")}, ${mark.as("outline", JOURNEY, [{ from: at(3, 3), to: at(3, 2) }], "the arrow")} and ${mark.as("outline", CELL, [at(4, 1)], "the outlined goal")}.`,
    "callout",
  );
  const ops = (() => {
    const ds = pusher.newDrawState(state, TS);
    const dr = new RecordingDrawing(pusher.colors(DEFAULT_BACKGROUND));
    pusher.redraw(dr, ds, {
      prev: null,
      state,
      dir: 1,
      ui: pusher.newUi(state),
      animTime: 0,
      flash: NO_FLASH,
      hint: { move: { move: "push" }, rung: "test", explanation: "test", words },
    });
    return dr.ops;
  })();
  /** Every op the square at `x`, `y` drew inside its clip. */
  const square = (x: number, y: number): DrawOp[] => {
    const i = ops.findIndex(
      (o) => o.op === "clip" && o.x === B + x * TS && o.y === B + y * TS,
    );
    expect(i).toBeGreaterThanOrEqual(0);
    return ops.slice(
      i + 1,
      ops.findIndex((o, j) => j > i && o.op === "unclip"),
    );
  };
  const arrowsOn = (x: number, y: number) =>
    opsOfKind(square(x, y), "polygon").filter((o) => o.fill === COL_HINT_OUTLINE);

  it("rings both squares of the push to make", () => {
    expect(opsOfKind(square(1, 1), "ring")).toHaveLength(1);
    expect(opsOfKind(square(2, 1), "ring")).toHaveLength(1);
    expect(opsOfKind(square(3, 1), "ring")).toHaveLength(0);
  });

  it("stripes both squares of a striped push, under the crate", () => {
    const crate = square(1, 1);
    const hatch = crate.findIndex((o) => o.op === "hatch");
    expect(hatch).toBeGreaterThanOrEqual(0);
    expect(crate.findIndex((o) => paintsWith(o, COL_BARREL))).toBeGreaterThan(hatch);
    expect(opsOfKind(square(1, 2), "hatch")).toHaveLength(1);
    expect(opsOfKind(square(2, 1), "hatch")).toHaveLength(0);
  });

  it("draws an outlined push as an arrow across both its squares", () => {
    const [from] = arrowsOn(3, 3);
    const [to] = arrowsOn(3, 2);
    expect(from).toBeDefined();
    // The same arrow, from the crate's middle up to the next square's.
    expect(to?.points).toEqual(from?.points);
    const top = Math.min(...(from?.points ?? []).map(([, py]) => py));
    expect(top).toBeLessThan(B + 3 * TS);
    expect(arrowsOn(3, 4)).toHaveLength(0);
  });

  it("outlines a goal on its square's edge", () => {
    expect(
      opsOfKind(square(4, 1), "rect").filter((o) => o.color === COL_HINT_OUTLINE),
    ).toHaveLength(4);
  });
});
