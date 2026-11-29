/**
 * A planning game's input, drawing and text, on two fixtures: `toggling`,
 * whose press changes a dealt set of squares and shows it as a diagram, and
 * `stepping`, whose press gives only where its piece goes.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/stepping/stepping.compiled.ts";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { CURSOR_RIGHT, CURSOR_SELECT, LEFT_BUTTON } from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { positionParts } from "./game.ts";
import { border, CHANGE_TIME } from "./render.ts";

const toggle = positionParts("toggling", toggling);
const step = positionParts("stepping", stepping);

const TS = 48;
const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});
const NOWHERE = { x: -1, y: -1 };

/** Squares 0 and 2 shaded; each square's set is itself and the next. */
const start = toggle.newState(toggle.decodeParams("2x2"), "c631,a");

describe("a press on a planning game's board", () => {
  it("is the move whose tapped binder is its square", () => {
    const ui = toggle.newUi(start);
    const ds = toggle.newDrawState(start, TS);
    expect(toggle.interpretMove(start, ui, ds, middle(1, 1), LEFT_BUTTON)).toEqual({
      move: "press",
      c: 3,
    });
  });

  it("takes the binder the tap does not give from the position", () => {
    const s = step.newState(step.decodeParams("3x2"), "80,40");
    const ui = step.newUi(s);
    const ds = step.newDrawState(s, TS);
    const press = (x: number, y: number) =>
      step.interpretMove(s, ui, ds, middle(x, y), LEFT_BUTTON);
    expect(press(0, 1)).toEqual({ move: "step", a: 0, b: 3 });
    // Not beside the piece, and off the board.
    expect(press(2, 1)).toBeNull();
    expect(press(3, 0)).toBeNull();
  });

  it("makes no move where the rules allow none", () => {
    // Square 0's set is empty: `0000 0110 0011 0001`.
    const s = toggle.newState(toggle.decodeParams("2x2"), "0631,a");
    const ds = toggle.newDrawState(s, TS);
    expect(
      toggle.interpretMove(s, toggle.newUi(s), ds, middle(0, 0), LEFT_BUTTON),
    ).toBeNull();
  });

  it("is made by the keyboard at its cursor", () => {
    const ui = toggle.newUi(start);
    const ds = toggle.newDrawState(start, TS);
    const key = (button: number) =>
      toggle.interpretMove(start, ui, ds, NOWHERE, button);
    expect(key(CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT)).toEqual({ move: "press", c: 1 });
  });
});

describe("a planning game's drawing", () => {
  type State = typeof start;

  /** What a frame of `state` paints on `ds`. */
  const frame = (
    ds: ReturnType<typeof toggle.newDrawState>,
    state: State,
    prev: State | null = null,
    animTime = 0,
  ): DrawOp[] => {
    const dr = new RecordingDrawing(toggle.colors(DEFAULT_BACKGROUND));
    toggle.redraw(dr, ds, {
      prev,
      state,
      dir: 1,
      ui: toggle.newUi(state),
      animTime,
      flash: NO_FLASH,
    });
    return dr.ops;
  };
  const count = (ops: readonly DrawOp[], op: DrawOp["op"]) =>
    ops.filter((o) => o.op === op).length;

  it("gives each value its piece, and paints a settled board once", () => {
    const ds = toggle.newDrawState(start, TS);
    const ops = frame(ds, start);
    // Values 1, 0, 1, 0: value 0 is the pair's first piece, a block.
    expect(
      ops.map((o) => o.op).filter((op) => op === "polygon" || op === "circle"),
    ).toEqual(["circle", "polygon", "circle", "polygon"]);
    // The grid's six lines, and four for each of the three members that are
    // another square.
    expect(count(ops, "line")).toBe(6 + 4 * 3);
    expect(frame(ds, start)).toEqual([]);
  });

  it("shrinks a changed square's old piece, then grows its new one", () => {
    const ds = toggle.newDrawState(start, TS);
    frame(ds, start);
    // Squares 0, a disc, and 1, a block, change.
    const next = toggle.executeMove(start, { move: "press", c: 0 });
    const shapes = (at: number) =>
      frame(ds, next, start, at * CHANGE_TIME)
        .filter((o) => o.op === "polygon" || o.op === "circle")
        .map((o) => o.op);
    expect(shapes(0.25)).toEqual(["circle", "polygon"]);
    expect(shapes(0.75)).toEqual(["polygon", "circle"]);
    // With no diagram while it changes, and one when it has.
    expect(count(frame(ds, next, start, 0.8 * CHANGE_TIME), "line")).toBe(0);
    expect(count(frame(ds, next), "line")).toBe(4 * 2);
    expect(frame(ds, next)).toEqual([]);
  });
});

describe("a planning game's text", () => {
  it("is each value's glyph", () => {
    const s = step.newState(step.decodeParams("3x2"), "80,40");
    expect(step.textFormat(s)).toBe("@..\n...\n");
  });

  it("with a diagram, puts a square's glyph at each member of its set", () => {
    expect(toggle.textFormat(start)).toBe(
      [
        "+---+---+",
        "|   |   |",
        "| xx| o |",
        "|   |o  |",
        "+---+---+",
        "|   |   |",
        "| xx| o |",
        "|   |   |",
        "+---+---+",
        "",
      ].join("\n"),
    );
  });
});
