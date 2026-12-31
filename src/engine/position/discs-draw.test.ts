/**
 * A planning game's board of discs, drawn: on the `pegging` fixture, what each
 * frame shows as assertions on its ops, and the settled board whole, in both
 * schemes, for what no assertion names.
 */

import { describe, expect, it } from "vitest";
import * as doubling from "../../generated/engine/testing/fixtures/doubling/doubling.compiled.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { darkValue } from "../color/color-token.ts";
import { TWO } from "../color/colors.ts";
import { HELD } from "../color/palette.ts";
import { COL_CURSOR, COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  CELL,
  JOURNEY,
  type MarkKind,
  mark,
  phrase,
  type Sentence,
  unshaped,
} from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import {
  type Flash,
  NO_FLASH,
  WIN_BODY,
  WIN_NONE,
  winSlot,
} from "../render/win-wave.ts";
import {
  clippedTo,
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
  rgbLabel,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { LIFT, type Lifted } from "./carry-input.ts";
import { discsColors } from "./discs-draw.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";

const fixture = positionParts("pegging", pegging);
const TS = 33;
const B = border(TS);
const W = 7;
/** The 7×7 cross with its middle a hole. */
const DESC = "OOPPPOOOOPPPOOPPPPPPPPPPHPPPPPPPPPPOOPPPOOOOPPPOO";
const DARK: Color = [0.12, 0.12, 0.12];

const made = fixture.newState(fixture.decodeParams("7x7cross"), DESC);
const HOLE = 24;
/** The squares of the cross. */
const SQUARES = [...DESC].flatMap((c, i) => (c === "O" ? [] : [i]));

/** What a frame shows, as it is asked for. */
interface Shown {
  readonly state?: typeof made;
  /** The square the keyboard's cursor is on. */
  readonly cursor?: Point;
  /** A piece picked up from the keyboard, or by a tap. */
  readonly held?: number;
  /** A piece dragged, and where the pointer is. */
  readonly dragged?: { readonly from: number; readonly at: Point };
  readonly flash?: Flash;
  /** The squares a hint rings, outlines and stripes, by index. */
  readonly marks?: {
    readonly ring: number;
    readonly outline: number;
    readonly stripes: number;
  };
}

const at = (c: number): Point => ({ x: c % W, y: Math.floor(c / W) });
const lift = (s: Shown): Lifted | null =>
  s.dragged !== undefined
    ? { from: s.dragged.from, dragged: true, pointer: s.dragged.at, again: false }
    : s.held === undefined
      ? null
      : { from: s.held, dragged: false, pointer: null, again: false };

/** The frames of one draw state, showing `shown` one after another. */
function drawn(
  shownFrames: readonly Shown[],
  palette = DEFAULT_BACKGROUND,
): DrawOp[][] {
  const ds = fixture.newDrawState(made, TS);
  return shownFrames.map((shown) => {
    const ui = fixture.newUi(made);
    const cursor = shown.cursor;
    ui.cursor =
      cursor === undefined
        ? { x: 0, y: 0, visible: false }
        : { ...cursor, visible: true };
    LIFT.of(ui).lifted = lift(shown);
    const words = sentence(shown, CELL, at);
    const dr = new RecordingDrawing(fixture.colors(palette));
    fixture.redraw(dr, ds, {
      prev: null,
      state: shown.state ?? made,
      dir: 1,
      ui,
      animTime: 0,
      flash: shown.flash ?? NO_FLASH,
      ...(words === null
        ? {}
        : {
            hint: {
              move: { move: "jump", f: 0, o: 0, t: 0 },
              rung: "test",
              explanation: words.text,
              words,
            },
          }),
    });
    return dr.ops;
  });
}

/** A sentence that marks the squares `shown` names, each as `kind` has it. */
function sentence<E>(
  { marks }: Shown,
  kind: MarkKind<E>,
  place: (c: number) => E,
): Sentence | null {
  if (marks === undefined) return null;
  return unshaped(
    phrase`${mark.as("ring", kind, [place(marks.ring)], "the ring")} beside ${mark.as("outline", kind, [place(marks.outline)], "the outline")} and ${mark.as("stripes", kind, [place(marks.stripes)], "the stripes")}.`,
    "callout",
  );
}

/** Square `c`'s box, and its middle. */
const box = (c: number): Rect => ({
  x: B + at(c).x * TS,
  y: B + at(c).y * TS,
  w: TS,
  h: TS,
});
const middle = (c: number): Point => ({
  x: box(c).x + Math.floor(TS / 2),
  y: box(c).y + Math.floor(TS / 2),
});

/** The middle of square `c`'s face, inside the grid line, where a disc is. */
const face = (c: number): Point => ({ x: middle(c).x + 1, y: middle(c).y + 1 });

const PEG = rgbLabel(TWO[1]);
const discs = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "circle").filter((o) => o.fillRgb === PEG);
/** The rings that mark a hole: the small unfilled circles. */
const holes = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "circle").filter((o) => o.fill < 0 && o.r < TS / 4);
const heldRings = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "circle").filter((o) => o.fillRgb === rgbLabel(HELD));
const brackets = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "line").filter((o) => o.color === COL_CURSOR);
const centers = (ops: readonly { cx: number; cy: number }[]) =>
  ops.map((o) => ({ x: o.cx, y: o.cy }));
/** The squares `ops` repaints, by index. */
const repainted = (ops: readonly DrawOp[]): number[] =>
  opsOfKind(ops, "clip").map((o) => ((o.y - B) / TS) * W + (o.x - B) / TS);

describe("a board of discs", () => {
  for (const [name, palette] of [
    ["light", DEFAULT_BACKGROUND],
    ["dark", DARK],
  ] as const)
    it(`draws the settled board, ${name}`, () => {
      expect(drawn([{}], palette)[0]).toMatchSnapshot();
    });

  it("is in the description's dark palette in dark", () => {
    expect(fixture.colors(DARK)).toEqual(discsColors(DARK));
    expect(darkValue(discsColors(DARK)[5])).toBeDefined();
  });

  it("draws a cell where the board has one, a disc on a peg, a ring in a hole", () => {
    const [ops] = drawn([{}]);
    // 33 cells of the cross, each a face inside its grid line.
    expect(repainted(ops)).toEqual(SQUARES);
    const faces = opsOfKind(ops, "rect").filter(
      (o) => o.w === TS - 1 && o.h === TS - 1,
    );
    expect(faces).toHaveLength(SQUARES.length);
    expect(centers(discs(ops))).toEqual(SQUARES.filter((c) => c !== HOLE).map(face));
    expect(discs(clippedTo(ops, box(HOLE)))).toEqual([]);
    expect(centers(holes(ops))).toEqual([middle(HOLE), middle(HOLE)]);
    expect(brackets(ops)).toEqual([]);
    expect(heldRings(ops)).toEqual([]);
  });

  it("brackets the cursor's square, on a peg or a hole, and takes them off", () => {
    const [onPeg, onHole, gone] = drawn([
      { cursor: { x: 2, y: 0 } },
      { cursor: at(HOLE) },
      {},
    ]);
    for (const [ops, c] of [
      [onPeg, 2],
      [onHole, HOLE],
    ] as const) {
      const lines = brackets(ops);
      expect(lines).toHaveLength(8);
      expect(lines).toEqual(brackets(clippedTo(ops, box(c))));
    }
    expect(repainted(onHole)).toEqual([2, HOLE]);
    expect(repainted(gone)).toEqual([HOLE]);
    expect(brackets(gone)).toEqual([]);
  });

  it("rings a peg picked up, inside the cursor's brackets, and puts it down", () => {
    const [up, down] = drawn([{ cursor: { x: 3, y: 1 }, held: 10 }, {}]);
    const cell = clippedTo(up, box(10));
    const [ring] = heldRings(up);
    const [disc] = discs(cell);
    expect(centers(heldRings(cell))).toEqual([face(10)]);
    expect(centers([disc])).toEqual([face(10)]);
    expect(disc.r).toBeLessThan(ring.r);
    expect(brackets(cell)).toHaveLength(8);
    expect(repainted(down)).toEqual([10]);
    expect(heldRings(down)).toEqual([]);
    expect(discs(down).map((o) => o.r)).toEqual([ring.r]);
  });

  it("carries a dragged peg under the pointer, over the board", () => {
    const [first, moved, down] = drawn([
      { dragged: { from: 10, at: { x: 100, y: 120 } } },
      { dragged: { from: 10, at: { x: 104, y: 124 } } },
      {},
    ]);
    // Where it came from shows as a hole.
    expect(discs(clippedTo(first, box(10)))).toEqual([]);
    expect(holes(clippedTo(first, box(10)))).toHaveLength(2);
    expect(heldRings(first)).toEqual([]);
    // The sprite is drawn last, so over every square.
    // Its face's middle, a pixel inside its box, on the pointer.
    expect(centers(discs(first)).at(-1)).toEqual({ x: 101, y: 121 });
    expect(centers(discs(moved))).toEqual([{ x: 105, y: 125 }]);
    expect(centers(discs(down))).toEqual([face(10)]);
  });

  it("rings, outlines and stripes the squares a hint marks, and clears them", () => {
    const [ops, cleared] = drawn([
      { marks: { ring: HOLE, outline: 10, stripes: 17 } },
      {},
    ]);
    const rings = opsOfKind(ops, "ring");
    expect(rings).toEqual(opsOfKind(clippedTo(ops, box(HOLE)), "ring"));
    expect(rings).toHaveLength(1);
    // Beside the disc: the ring keeps to the margin of its square.
    expect(rings[0].w).toBeGreaterThan(TS - 6);
    expect(rings[0].w).toBeLessThanOrEqual(TS);
    const outlines = opsOfKind(ops, "circle").filter(
      (o) => o.outline === COL_HINT_OUTLINE,
    );
    expect(centers(outlines)).toEqual([middle(10), middle(10)]);
    const hatches = opsOfKind(ops, "hatch");
    expect(hatches.map((o) => [o.x, o.y])).toEqual([[box(17).x + 1, box(17).y + 1]]);
    expect(repainted(cleared).sort((a, b) => a - b)).toEqual([10, 17, HOLE]);
    expect(opsOfKind(cleared, "ring")).toEqual([]);
    expect(opsOfKind(cleared, "hatch")).toEqual([]);
    expect(cleared.some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(false);
  });

  it("draws an arrow along each of several striped jumps, and none along one alone", () => {
    const jump = (from: number, to: number) => ({ from: at(from), to: at(to) });
    const arrows = (jumps: readonly { from: Point; to: Point }[]) => {
      const words = unshaped(
        phrase`${mark.as("stripes", JOURNEY, [...jumps], "the striped jumps")}.`,
        "callout",
      );
      const dr = new RecordingDrawing(fixture.colors(DEFAULT_BACKGROUND));
      fixture.redraw(dr, fixture.newDrawState(made, TS), {
        prev: null,
        state: made,
        dir: 1,
        ui: fixture.newUi(made),
        animTime: 0,
        flash: NO_FLASH,
        hint: {
          move: { move: "jump", f: 0, o: 0, t: 0 },
          rung: "test",
          explanation: words.text,
          words,
        },
      });
      const heads = opsOfKind(dr.ops, "polygon").map((o) => JSON.stringify(o.points));
      return { heads: new Set(heads).size, hatched: opsOfKind(dr.ops, "hatch").length };
    };
    // Side by side, their stripes are one block of six squares.
    expect(arrows([jump(10, HOLE)])).toEqual({ heads: 0, hatched: 3 });
    expect(arrows([jump(10, HOLE), jump(11, HOLE + 1)])).toEqual({
      heads: 2,
      hatched: 6,
    });
  });

  it("outlines inside the ring where one square has both", () => {
    const [ops] = drawn([{ marks: { ring: 10, outline: 10, stripes: 17 } }]);
    const [ring] = opsOfKind(ops, "ring");
    const [outline] = opsOfKind(ops, "circle").filter(
      (o) => o.outline === COL_HINT_OUTLINE,
    );
    // Within the ring's stroke, two pixels a side.
    expect(2 * outline.r).toBeLessThanOrEqual(ring.w - 2);
  });

  it("flashes the squares the win's sweep has reached", () => {
    const [ops] = drawn([
      {
        flash: {
          time: 0.1,
          winning: true,
          win: (step) => (step === 3 ? WIN_BODY : WIN_NONE),
        },
      },
    ]);
    const lit = SQUARES.filter((c) =>
      clippedTo(ops, box(c)).some((o) => paintsWith(o, winSlot(WIN_BODY))),
    );
    expect(lit).toEqual(SQUARES.filter((c) => at(c).x - at(c).y === 3));
    expect(lit.length).toBeGreaterThan(1);
  });

  it("repaints only the squares a move changes", () => {
    // 38 jumps over 31 into the middle: three squares change.
    const next = fixture.executeMove(made, { move: "jump", f: 38, o: 31, t: HOLE });
    const [, same, jumped] = drawn([{}, {}, { state: next }]);
    expect(same).toEqual([]);
    expect(repainted(jumped)).toEqual([HOLE, 31, 38]);
  });
});

describe("a board of discs' text", () => {
  it("is each square's value", () => {
    expect(fixture.textFormat(made)).toMatchInlineSnapshot(`
      "2211122
      2211122
      1111111
      1110111
      1111111
      2211122
      2211122
      "
    `);
  });
});

describe("a board of numbered discs", () => {
  const numbers = positionParts("doubling", doubling);
  const start = numbers.newState(
    numbers.decodeParams("3x3de"),
    "1,1,2,4,16,32,128,512,512",
  );
  const spot = (c: number): Rect => ({
    x: B + (c % 3) * TS,
    y: B + Math.floor(c / 3) * TS,
    w: TS,
    h: TS,
  });
  const paint = (
    frames: readonly {
      state?: typeof start;
      lift?: Lifted;
      arrows?: readonly [Point, Point][];
    }[],
  ): DrawOp[][] => {
    const ds = numbers.newDrawState(start, TS);
    return frames.map(({ state = start, lift = null, arrows }) => {
      const ui = numbers.newUi(start);
      LIFT.of(ui).lifted = lift;
      const dr = new RecordingDrawing(numbers.colors(DEFAULT_BACKGROUND));
      const words =
        arrows === undefined
          ? null
          : unshaped(
              phrase`${mark.as(
                "outline",
                JOURNEY,
                arrows.map(([from, to]) => ({ from, to })),
                "the arrows",
              )}.`,
              "callout",
            );
      numbers.redraw(dr, ds, {
        prev: null,
        state,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
        ...(words === null
          ? {}
          : {
              hint: {
                move: { move: "merge", f: 0, t: 1 },
                rung: "test",
                explanation: words.text,
                words,
              },
            }),
      });
      return dr.ops;
    });
  };
  const texts = (ops: readonly DrawOp[]) => opsOfKind(ops, "text").map((o) => o.text);
  const merged = numbers.executeMove(start, { move: "merge", f: 0, t: 1 });

  /** The colors of the filled circles, one a disc. */
  const fills = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "circle").flatMap((o) => (o.fill < 0 ? [] : [o.fillRgb]));

  it("gives equal numbers one color, and each doubling another", () => {
    const [ops] = paint([{}]);
    const [one, again, ...others] = fills(ops);
    expect(again).toBe(one);
    expect(others.at(-1)).toBe(others.at(-2));
    // 1, 2, 4, 16, 32, 128 and 512.
    expect(new Set([one, ...others]).size).toBe(7);
  });

  it("shows each number on its disc, smaller the more digits it has", () => {
    const [ops] = paint([{}]);
    expect(texts(ops)).toEqual(["1", "1", "2", "4", "16", "32", "128", "512", "512"]);
    expect(fills(ops)).toHaveLength(9);
    const [one, two, three] = [0, 4, 6].map(
      (c) => opsOfKind(clippedTo(ops, spot(c)), "text")[0].size,
    );
    expect(one).toBeGreaterThan(two);
    expect(two).toBeGreaterThan(three);
  });

  it("repaints the two squares of a merge, the emptied one with no place to land", () => {
    const [, ops] = paint([{}, { state: merged }]);
    expect(texts(ops)).toEqual(["2"]);
    expect(opsOfKind(ops, "clip")).toHaveLength(2);
    expect(holes(ops)).toEqual([]);
    expect(fills(clippedTo(ops, spot(0)))).toEqual([]);
  });

  it("carries the number with a dragged disc", () => {
    const lift = {
      from: 6,
      dragged: true,
      pointer: { x: 70, y: 20 },
      again: false,
    } as const;
    const [whole, ops] = paint([{}, { lift }]);
    expect(texts(ops)).toEqual(["128"]);
    // In its own color, from where nothing is left.
    expect(fills(ops)).toEqual([fills(whole)[6]]);
  });

  it("draws an arrow to the square beside across the two, and no third", () => {
    const [, ops] = paint([
      {},
      {
        arrows: [
          [
            { x: 1, y: 1 },
            { x: 1, y: 2 },
          ],
        ],
      },
    ]);
    expect(opsOfKind(ops, "clip").map((o) => [o.x, o.y])).toEqual(
      [4, 7].map((c) => [spot(c).x, spot(c).y]),
    );
    for (const c of [4, 7])
      expect(clippedTo(ops, spot(c)).some((o) => paintsWith(o, COL_HINT_OUTLINE))).toBe(
        true,
      );
  });

  it("is written in columns, a dot where a square is empty", () => {
    expect(numbers.textFormat(merged)).toBe("  .   2   2\n  4  16  32\n128 512 512\n");
  });
});
