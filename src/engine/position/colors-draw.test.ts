/**
 * A planning game's board of colors, drawn: on the `tinting` fixture, each
 * square in the free color of its tint, with a line where two neighbors
 * differ, the cursor and a hint's marks on it.
 */

import { describe, expect, it } from "vitest";
import * as tinting from "../../generated/engine/testing/fixtures/tinting/tinting.compiled.ts";
import { darkValue } from "../color/color-token.ts";
import { BLACK, FREE, FREE_NAMES } from "../color/colors.ts";
import { COL_ERROR, COL_FLASH, COL_HINT_OUTLINE } from "../color/roles.ts";
import { CELL, mark, phrase, type Sentence, unshaped } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import {
  type Flash,
  NO_FLASH,
  ownFlash,
  WIN_BODY,
  WIN_NONE,
} from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import {
  COL_BOUND,
  COL_ON_SQUARE,
  COL_SQUARE,
  colorsColors,
  colorWord,
  MOST_COLORS,
} from "./colors-draw.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { border } from "./render.ts";

const tint = positionParts("tinting", tinting);
type State = ReturnType<typeof tint.newState>;

const TS = 48;
const B = border(TS);
/** The line between two colors at this size. */
const LINE = 1;

/** Tints `0 0 1` over `1 2 2`. */
const start = tint.newState(tint.decodeParams("3x2c3"), "001122,9");

interface Shown {
  readonly ui?: PositionUi;
  readonly flash?: Flash;
  readonly words?: Sentence | null;
}

function frame(
  ds: ReturnType<typeof tint.newDrawState>,
  state: State = start,
  { ui = tint.newUi(state), flash = NO_FLASH, words = null }: Shown = {},
): DrawOp[] {
  const dr = new RecordingDrawing(tint.colors(DEFAULT_BACKGROUND));
  tint.redraw(dr, ds, {
    prev: null,
    state,
    dir: 1,
    ui,
    animTime: 0,
    flash,
    ...(words === null
      ? {}
      : {
          hint: {
            move: { move: "press", c: 0 },
            rung: "test",
            explanation: words.text,
            words,
          },
        }),
  });
  return dr.ops;
}

const fresh = () => tint.newDrawState(start, TS);
const rects = (ops: readonly DrawOp[], color: number) =>
  opsOfKind(ops, "rect").filter((o) => o.color === color);

describe("a board of colors", () => {
  it("paints each square the free color of its value, and a settled board once", () => {
    const ds = fresh();
    const ops = frame(ds);
    const squares = opsOfKind(ops, "rect").filter((o) => o.w === TS && o.h === TS);
    expect(squares.map((o) => o.color - COL_SQUARE)).toEqual([0, 0, 1, 1, 2, 2]);
    const palette = tint.colors(DEFAULT_BACKGROUND);
    for (let v = 0; v < 3; v++) expect(palette[COL_SQUARE + v]).toBe(FREE[v]);
    expect(frame(ds)).toEqual([]);
  });

  it("draws a line where two neighbors differ, and none between two alike", () => {
    const ops = frame(fresh());
    /** A line down the side between square `(x, y)` and the one right of
     * it, as either square draws its half. */
    const between = (x: number, y: number) =>
      rects(ops, COL_BOUND).some(
        (r) =>
          r.h === TS &&
          r.w === LINE &&
          r.y === B + y * TS &&
          (r.x === B + (x + 1) * TS - LINE || r.x === B + (x + 1) * TS),
      );
    expect(between(0, 0)).toBe(false);
    expect(between(1, 0)).toBe(true);
    expect(between(0, 1)).toBe(true);
    expect(between(1, 1)).toBe(false);
  });

  it("frames the board in the line's color on its first frame", () => {
    const [outer] = rects(frame(fresh()), COL_BOUND);
    expect(outer).toMatchObject({ x: B - LINE, y: B - LINE, w: 3 * TS + 2 * LINE });
  });

  it("repaints only the squares a move changes, and those whose lines it moves", () => {
    const ds = fresh();
    frame(ds);
    // Square 2's tint 1 becomes 2, as its neighbor below is: its own color,
    // the line between them, which square 5 draws too, and square 4's
    // corner. Square 1 still differs from each of its neighbors.
    const next = tint.executeMove(start, { move: "press", c: 2 });
    const painted = opsOfKind(frame(ds, next), "rect")
      .filter((o) => o.w === TS && o.h === TS)
      .map((o) => ((o.y - B) / TS) * 3 + (o.x - B) / TS);
    expect(painted.sort()).toEqual([2, 4, 5]);
  });

  it("draws the cursor in black, in both schemes, inside its square", () => {
    const ui = { ...tint.newUi(start) };
    ui.cursor = { x: 1, y: 1, visible: true };
    const lines = opsOfKind(frame(fresh(), start, { ui }), "line");
    expect(lines).toHaveLength(4);
    for (const l of lines) {
      expect(l.color).toBe(COL_ON_SQUARE);
      expect(Math.min(l.x1, l.x2)).toBeGreaterThan(B + TS);
      expect(Math.max(l.y1, l.y2)).toBeLessThan(B + 2 * TS);
    }
    const palette = colorsColors(DEFAULT_BACKGROUND);
    expect(palette[COL_ON_SQUARE]).toBe(BLACK);
    expect(darkValue(palette[COL_ON_SQUARE])).toEqual([0, 0, 0]);
  });

  it("rings and outlines a square inside its lines", () => {
    const at = (c: number): Point => ({ x: c % 3, y: Math.floor(c / 3) });
    const words = unshaped(
      phrase`${mark.as("ring", CELL, [at(4)], "the ringed square")} beside ${mark.as("outline", CELL, [at(0)], "the outlined square")}.`,
      "callout",
    );
    const ops = frame(fresh(), start, { words });
    const [ring, ...more] = opsOfKind(ops, "ring");
    expect(more).toEqual([]);
    expect(ring.x).toBeGreaterThanOrEqual(B + TS + LINE);
    expect(ring.x + ring.w).toBeLessThanOrEqual(B + 2 * TS - LINE);
    const outline = rects(ops, COL_HINT_OUTLINE);
    expect(outline.length).toBeGreaterThan(0);
    for (const r of outline) {
      expect(r.x).toBeGreaterThanOrEqual(B + LINE);
      expect(r.x + r.w).toBeLessThanOrEqual(B + TS - LINE);
    }
  });

  it("spreads the win flash from the cell its draw names, across and down", () => {
    /** The squares lit by a flash whose wave is at step `at`. */
    const litAt = (at: number) => {
      const flash: Flash = {
        time: 0.1,
        winning: true,
        win: (step) => (step === at ? WIN_BODY : WIN_NONE),
      };
      return opsOfKind(frame(fresh(), start, { flash }), "rect")
        .filter((o) => o.w === TS && o.h === TS && o.color === COL_FLASH)
        .map((o) => ((o.y - B) / TS) * 3 + (o.x - B) / TS);
    };
    // The fixture's source is the top right corner.
    expect(litAt(0)).toEqual([2]);
    expect(litAt(1)).toEqual([1, 5]);
    expect(litAt(3)).toEqual([3]);
  });

  it("blinks every square in the error color, its lines kept", () => {
    const ops = frame(fresh(), start, { flash: ownFlash(0.01) });
    const squares = opsOfKind(ops, "rect").filter((o) => o.w === TS && o.h === TS);
    expect(squares.map((o) => o.color)).toEqual(Array(6).fill(COL_ERROR));
    expect(rects(ops, COL_BOUND).length).toBe(rects(frame(fresh()), COL_BOUND).length);
  });

  it("says a value by its color's name", () => {
    expect(colorWord(1)).toBe(FREE_NAMES[1]);
    expect(MOST_COLORS).toBe(FREE_NAMES.length);
  });

  it("refuses a board whose most value has no color", () => {
    expect(() => tint.newState(tint.decodeParams("2x1c11"), "00,1")).toThrow(
      "more values than the 10 colors",
    );
  });
});

describe("a board of colors' text", () => {
  it("is each square's value", () => {
    expect(tint.textFormat(start)).toBe("001\n122\n");
  });
});
