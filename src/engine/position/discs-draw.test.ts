/**
 * A planning game's board of discs, drawn: on the `pegging` fixture, beside
 * the hand-written Pegs it describes, whose frames it reproduces op for op, in
 * both schemes: a disc, a hole's ring, no cell off the board, the cursor, a
 * lifted piece, a dragged one, a hint's marks and the win flash.
 */

import { describe, expect, it } from "vitest";
import { pegsGame } from "../../games/pegs/index.ts";
import { PEG } from "../../games/pegs/kinds.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { darkValue } from "../color/color-token.ts";
import {
  CELL,
  type MarkKind,
  mark,
  phrase,
  type Sentence,
  unshaped,
} from "../contract/hint-words.ts";
import type { Color, Point } from "../contract/types.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { discsColors } from "./discs-draw.ts";
import { positionParts } from "./game.ts";
import type { Lifted } from "./input.ts";
import { border } from "./render.ts";

const fixture = positionParts("pegging", pegging);
const TS = 33;
const B = border(TS);
const W = 7;
/** The 7×7 cross with its middle a hole. */
const DESC = "OOPPPOOOOPPPOOPPPPPPPPPPHPPPPPPPPPPOOPPPOOOOPPPOO";

const made = fixture.newState(fixture.decodeParams("7x7cross"), DESC);
const written = pegsGame.newState(pegsGame.decodeParams("7x7cross"), DESC);

/** What a frame of either game shows, as it is asked for. */
interface Shown {
  /** The square the keyboard's cursor is on. */
  readonly cursor?: Point;
  /** A piece picked up from the keyboard, or by a tap. */
  readonly held?: number;
  /** A piece dragged, and where the pointer is. */
  readonly dragged?: { readonly from: number; readonly at: Point };
  readonly flash?: Flash;
  /** The squares a hint rings, outlines and stripes, by index: one of each. */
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

/** The frames of the fixture, drawing `shown` after each in turn. */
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
    ui.lifted = lift(shown);
    const words = sentence(shown, CELL, at);
    const dr = new RecordingDrawing(fixture.colors(palette));
    fixture.redraw(dr, ds, {
      prev: null,
      state: made,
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

/** The hand-written game's frames of the same. */
function writtenFrames(
  shownFrames: readonly Shown[],
  palette = DEFAULT_BACKGROUND,
): DrawOp[][] {
  const ds = pegsGame.newDrawState(written, TS);
  return shownFrames.map((shown) => {
    const ui = pegsGame.newUi(written);
    if (shown.cursor === undefined) ui.cursor.visible = false;
    else {
      ui.cursor.x = shown.cursor.x;
      ui.cursor.y = shown.cursor.y;
      ui.cursor.visible = true;
    }
    if (shown.held !== undefined) {
      ui.cursor = { ...at(shown.held), visible: true };
      ui.curJumping = true;
    }
    if (shown.dragged !== undefined) {
      ui.dragging = true;
      ui.sx = at(shown.dragged.from).x;
      ui.sy = at(shown.dragged.from).y;
      ui.dx = shown.dragged.at.x;
      ui.dy = shown.dragged.at.y;
    }
    const words = sentence(shown, PEG, (c) => c);
    const dr = new RecordingDrawing(pegsGame.colors(palette));
    pegsGame.redraw(dr, ds, {
      prev: null,
      state: written,
      dir: 1,
      ui,
      animTime: 0,
      flash: shown.flash ?? NO_FLASH,
      ...(words === null
        ? {}
        : {
            hint: {
              move: { type: "jump", sx: 0, sy: 0, tx: 0, ty: 0 },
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

const SCENES: Record<string, readonly Shown[]> = {
  "a settled board": [{}, {}],
  "the cursor on a peg and on a hole": [
    { cursor: { x: 2, y: 0 } },
    { cursor: { x: 3, y: 3 } },
    {},
  ],
  "a peg picked up from the keyboard, and put down": [
    { cursor: { x: 3, y: 1 }, held: 10 },
    {},
  ],
  "a peg dragged over the board": [
    { dragged: { from: 10, at: { x: 100, y: 120 } } },
    { dragged: { from: 10, at: { x: 104, y: 124 } } },
    {},
  ],
  "a hint's ring, outline and stripes": [
    { marks: { ring: 24, outline: 10, stripes: 17 } },
    {},
  ],
  "the win flash": [
    {
      flash: {
        time: 0.1,
        winning: true,
        win: (step) => (step === 3 ? WIN_BODY : WIN_NONE),
      },
    },
  ],
};

describe("a board of discs", () => {
  for (const [scene, frames] of Object.entries(SCENES))
    it(`draws ${scene} as the hand-written Pegs does`, () => {
      expect(drawn(frames)).toEqual(writtenFrames(frames));
    });

  it("draws in dark too", () => {
    const dark: Color = [0.12, 0.12, 0.12];
    const frames: readonly Shown[] = [
      { cursor: { x: 2, y: 0 }, marks: { ring: 24, outline: 10, stripes: 17 } },
    ];
    expect(drawn(frames, dark)).toEqual(writtenFrames(frames, dark));
    expect(fixture.colors(dark)).toEqual(discsColors(dark));
    expect(darkValue(discsColors(dark)[5])).toBeDefined();
  });

  it("draws no cell where the board has none, and a cell each where it has", () => {
    const [first] = drawn([{}]);
    // 33 cells of the cross, each a face inside its grid line.
    const faces = opsOfKind(first, "rect").filter(
      (o) => o.w === TS - 1 && o.h === TS - 1,
    );
    expect(faces).toHaveLength(33);
    expect(faces.some((o) => o.x === B + 1 && o.y === B + 1)).toBe(false);
  });

  it("repaints only the squares a move changes", () => {
    const ds = fixture.newDrawState(made, TS);
    const paint = (state: typeof made) => {
      const dr = new RecordingDrawing(fixture.colors(DEFAULT_BACKGROUND));
      fixture.redraw(dr, ds, {
        prev: null,
        state,
        dir: 1,
        ui: fixture.newUi(state),
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    };
    paint(made);
    expect(paint(made)).toEqual([]);
    // 38 jumps over 31 into the middle: three squares change.
    const next = fixture.executeMove(made, { move: "jump", f: 38, o: 31, t: 24 });
    expect(opsOfKind(paint(next), "clip")).toHaveLength(3);
  });
});

describe("a board of discs' text", () => {
  it("is each square's value", () => {
    expect(fixture.textFormat(made)?.split("\n")[3]).toBe(
      "1 1 1 0 1 1 1".replaceAll(" ", ""),
    );
  });
});
