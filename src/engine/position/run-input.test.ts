/**
 * Sokoban's three gestures on the `walking` fixture, as the compiler writes
 * them: a tap walks, a key steps and pushes what it steps into (`keys` with
 * `otherwise`), and a drag pushes a crate a run of squares, previewed while
 * the pointer is down and drawn sliding when it is let go.
 */

import { describe, expect, it } from "vitest";
import * as walking from "../../generated/engine/testing/fixtures/walking/walking.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  cancelDrags,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  liveDrag,
} from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { COL_AIM, COL_BARREL } from "./cells-draw.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";
import { runLine } from "./run-input.ts";

const game = positionParts("walking", walking);
const TS = 32;
const B = border(TS);
const params = game.decodeParams("6x4");
type State = ReturnType<typeof game.newState>;
const middle = (x: number, y: number): Point => ({
  x: B + x * TS + TS / 2,
  y: B + y * TS + TS / 2,
});

/** The man at (0,1), a crate lettered B at (2,1) and a wall at (5,1). */
const ROWS = ["ssssss", "usBssw", "ssssss", "ssssss"];

function play(rows: readonly string[] = ROWS) {
  const s = game.newState(params, rows.join(""));
  const ui = game.newUi(s);
  const ds = game.newDrawState(s, TS);
  return {
    s,
    ui,
    at: (p: Point, button: number) => game.interpretMove(s, ui, ds, p, button),
    key: (button: number) => game.interpretMove(s, ui, ds, { x: 0, y: 0 }, button),
  };
}

/** Where the man and the crates are on `s`. */
const where = (s: State) => ({
  man: s.position.man.indexOf(1),
  crates: [...s.position.crate.keys()].filter((c) => s.position.crate[c] === 1),
});

describe("a press and a drag", () => {
  it("walks where the man can go, a square he could push from too", () => {
    const p = play();
    expect(p.at(middle(4, 2), LEFT_BUTTON)).toMatchObject({ move: "walk", t: 16 });
    expect(p.at(middle(2, 0), LEFT_BUTTON)).toMatchObject({ move: "walk", t: 2 });
    expect(p.ui.run).toBeNull();
  });

  it("pushes a crate dragged the way it goes, a square for each square dragged", () => {
    const p = play();
    expect(p.at(middle(2, 1), LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(p.ui.run?.of).toEqual({ at: 8, from: -1, onto: -1 });
    expect(p.at(middle(4, 1), LEFT_DRAG)).toBe(UI_UPDATE);
    expect(p.ui.run?.of).toEqual({ at: 8, from: 8, onto: 10 });
    const made = p.at(middle(4, 1), LEFT_RELEASE);
    expect(made).toMatchObject({
      line: [
        { move: "push", s: 7, o: 8 },
        { move: "push", s: 8, o: 9 },
      ],
    });
    expect(p.ui.run).toBeNull();
    const after = game.executeMove(p.s, made as never);
    expect(where(after)).toEqual({ man: 9, crates: [10] });
    expect(after.count).toBe(2);
  });

  it("goes no further than the crate can", () => {
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    // Three squares dragged; the wall stops the crate after two.
    p.at(middle(5, 1), LEFT_DRAG);
    expect(p.ui.run?.of).toEqual({ at: 8, from: 8, onto: 10 });
  });

  it("pushes the crate beside the man, dragged from him toward it", () => {
    const p = play(["ssssss", "suBssw", "ssssss", "ssssss"]);
    expect(p.at(middle(1, 1), LEFT_BUTTON)).toBe(UI_UPDATE);
    p.at(middle(2, 1), LEFT_DRAG);
    expect(p.ui.run?.of).toEqual({ at: 7, from: 8, onto: 9 });
    expect(p.at(middle(2, 1), LEFT_RELEASE)).toMatchObject({
      move: "push",
      s: 7,
      o: 8,
    });
  });

  it("aims nothing dragged off the board", () => {
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    p.at(middle(4, 1), LEFT_DRAG);
    p.at({ x: B + 6 * TS + 4, y: middle(4, 1).y }, LEFT_DRAG);
    expect(p.ui.run?.of).toEqual({ at: 8, from: -1, onto: -1 });
  });

  it("is made by the drag a hint draws: one square from the crate", () => {
    // The hint's drag is the dragged cell's middle to the middle of the
    // square beyond it (`hint.ts`).
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    p.at(middle(3, 1), LEFT_DRAG);
    expect(p.at(middle(3, 1), LEFT_RELEASE)).toMatchObject({
      move: "push",
      s: 7,
      o: 8,
    });
  });

  it("is called off let go back where it started", () => {
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    p.at(middle(3, 1), LEFT_DRAG);
    expect(p.at(middle(2, 1), LEFT_DRAG)).toBe(UI_UPDATE);
    expect(p.ui.run?.of).toEqual({ at: 8, from: -1, onto: -1 });
    expect(p.at(middle(2, 1), LEFT_RELEASE)).toBe(UI_UPDATE);
  });

  it("aims nothing the way the man cannot get behind", () => {
    // Dragged west, the man would have to stand on the wall.
    const p = play(["ssssss", "suwBss", "ssssss", "ssssss"]);
    p.at(middle(3, 1), LEFT_BUTTON);
    expect(p.at(middle(2, 1), LEFT_DRAG)).toBeNull();
    expect(p.ui.run?.of).toEqual({ at: 9, from: -1, onto: -1 });
  });

  it("does not outlast a change of the board", () => {
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    // What the midend does when the board is replaced.
    cancelDrags(p.ui);
    expect(liveDrag(p.ui.run)).toBeNull();
  });
});

describe("a run's moves", () => {
  it("go on from the square each reached, while each is legal", () => {
    const { s } = play();
    const rules = walking.rules(describedSpace(walking.units, 6, 4), {}, []);
    const east = { x: 1, y: 0 };
    const pushes = (n: number) =>
      runLine({ runs: "push", drag: "o", behind: "s" }, rules, s, 8, east, n).map(
        (m) => (m as unknown as { o: number }).o,
      );
    expect(pushes(1)).toEqual([8]);
    expect(pushes(9)).toEqual([8, 9]);
    // West, the man would stand on the crate's far side, where he can.
    expect(
      runLine(
        { runs: "push", drag: "o", behind: "s" },
        rules,
        s,
        8,
        { x: -1, y: 0 },
        9,
      ),
    ).toHaveLength(2);
  });
});

/** The ops that painted the square at `x`, `y`: those inside its clip. */
function onSquare(ops: readonly DrawOp[], x: number, y: number): DrawOp[] {
  const i = ops.findIndex(
    (o) => o.op === "clip" && o.x === B + x * TS && o.y === B + y * TS,
  );
  if (i < 0) return [];
  const end = ops.findIndex((o, j) => j > i && o.op === "unclip");
  return ops.slice(i + 1, end);
}

describe("a run drawn", () => {
  it("is previewed by an arrow from the crate and an outline where it ends", () => {
    const p = play();
    const ds = game.newDrawState(p.s, TS);
    const frame = () => {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, ds, {
        prev: null,
        state: p.s,
        dir: 1,
        ui: p.ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    frame();
    p.at(middle(2, 1), LEFT_BUTTON);
    p.at(middle(4, 1), LEFT_DRAG);
    const ops = frame();
    const aimed = (x: number) =>
      onSquare(ops, x, 1).filter((o) => paintsWith(o, COL_AIM));
    // The arrow's shaft on the crate, and on the square it ends on its head
    // and the outline's twelve sides.
    expect(aimed(2).length).toBeGreaterThan(0);
    expect(aimed(4).filter((o) => o.op === "line").length).toBeGreaterThanOrEqual(12);
    expect(aimed(1)).toEqual([]);
    expect(onSquare(ops, 5, 1)).toEqual([]);
    // Called off, the squares it crossed are painted again without it.
    p.at(middle(2, 1), LEFT_DRAG);
    const off = frame();
    expect(onSquare(off, 4, 1).some((o) => paintsWith(o, COL_AIM))).toBe(false);
  });

  describe("let go", () => {
    const p = play();
    p.at(middle(2, 1), LEFT_BUTTON);
    p.at(middle(4, 1), LEFT_DRAG);
    const after = game.executeMove(p.s, p.at(middle(4, 1), LEFT_RELEASE) as never);
    const ui = game.newUi(after);
    /** Where each crate drawn is, in squares, `t` seconds from `prev` to
     * `state`: a square a frame leaves alone is not drawn again. */
    const cratesAt = (prev: State, state: State, t: number, dir: number) => {
      const ds = game.newDrawState(prev, TS);
      const frame = (from: State | null, to: State, animTime: number) => {
        const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
        game.redraw(dr, ds, {
          prev: from,
          state: to,
          dir,
          ui,
          animTime,
          flash: NO_FLASH,
        });
        return dr.ops;
      };
      frame(null, prev, 0);
      const mid = (v: readonly number[]) => (Math.min(...v) + Math.max(...v)) / 2;
      const ops = frame(prev, state, t);
      const at = opsOfKind(ops, "polygon")
        .filter((o) => o.fill === COL_BARREL)
        .map((o) => ({
          x: Math.round(((mid(o.points.map(([x]) => x)) - B - TS / 2) / TS) * 10) / 10,
          y:
            Math.round(((mid(o.points.map(([, y]) => y)) - B - TS / 2) / TS) * 10) / 10,
        }));
      return [...new Set(at.map((p) => JSON.stringify(p)))].map((p) => JSON.parse(p));
    };

    it("walks the man behind the crate and pushes it the whole run", () => {
      // The man's three steps: to (1,1), then the two pushes.
      const length = game.animLength?.(p.s, after, 1, ui) ?? 0;
      expect(length).toBeCloseTo(Math.sqrt(3) * 0.1);
      // Two steps in, the crate is halfway along its two squares, on (3,1);
      // a step later, three quarters along.
      expect(cratesAt(p.s, after, (length * 2) / 3, 1)).toEqual([{ x: 3, y: 1 }]);
      expect(cratesAt(p.s, after, (length * 5) / 6, 1)).toEqual([{ x: 3.5, y: 1 }]);
    });

    it("runs an undo back along the same squares", () => {
      const length = game.animLength?.(after, p.s, -1, ui) ?? 0;
      expect(length).toBeCloseTo(Math.sqrt(3) * 0.1);
      expect(cratesAt(after, p.s, length / 3, -1)).toEqual([{ x: 3, y: 1 }]);
    });
  });
});
