/**
 * A list board drawn as `cards`: on the `summing` fixture the places and the
 * target, the merge, the cursor, a hint's marks and the win flash, and the
 * layout a press reads, the text format and the merge read off two positions.
 * On the `combining` fixture, a `pick`'s buttons. What each frame shows is an
 * assertion on its ops; each fixture's settled board is also held whole, in
 * both schemes, for what no assertion names.
 */

import { describe, expect, it } from "vitest";
import * as combining from "../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import * as summing from "../../generated/engine/testing/fixtures/summing/summing.compiled.ts";
import { highlightWash } from "../color/palette.ts";
import { COL_CURSOR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { CELL, type MarkKind, mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Color, Point, Rect } from "../contract/types.ts";
import { CURSOR_DOWN, CURSOR_RIGHT, LEFT_BUTTON } from "../input/pointer.ts";
import {
  type Flash,
  NO_FLASH,
  WIN_BODY,
  WIN_NONE,
  winSlot,
} from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  paintsWith,
  RecordingDrawing,
  rgbLabel,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { MERGE_SECONDS, mergeOf } from "./cards-draw.ts";
import { cardsLayout, middleOf } from "./cards-layout.ts";
import { positionParts } from "./game.ts";
import { BUTTON, PICK, type Picked } from "./pick-input.ts";

const fixture = positionParts("summing", summing);
const TS = 64;
/** Six numbers, the pot on the 50, and a target. */
const DESC = "25,50,3,7,8,1,0,1,0,0,0,0=952";
const made = fixture.newState(fixture.decodeParams("6"), DESC);
/** The 3 added into the pot, the 50: it reads 53, made of 50 + 3. */
const after = fixture.executeMove(made, { move: "add", a: 2, b: 1 });
const LAYOUT = cardsLayout({ places: 6, row: 3, target: true, buttons: 0 }, TS);
const TARGET = LAYOUT.target as Rect;
const VALUES = ["25", "50", "3", "7", "8", "1"];

const DARK: Color = [0.12, 0.12, 0.12];
const SCHEMES = [
  ["light", DEFAULT_BACKGROUND],
  ["dark", DARK],
] as const;

interface Shown {
  readonly state?: typeof made;
  readonly cursor?: number;
  readonly merging?: number;
  readonly flash?: Flash;
  readonly ring?: readonly number[];
  readonly outline?: readonly number[];
}

function words<E>(shown: Shown, kind: MarkKind<E>, place: (c: number) => E) {
  const { ring = [], outline = [] } = shown;
  if (ring.length === 0 && outline.length === 0) return null;
  return unshaped(
    phrase`${mark.as("ring", kind, ring.map(place), "the ring")} beside ${mark.as("outline", kind, outline.map(place), "the outline")}.`,
    "callout",
  );
}

const cellOf = (c: number): Point => ({ x: c, y: 0 });

function theFixture(
  shown: Shown,
  scheme: Color = DEFAULT_BACKGROUND,
  ds = fixture.newDrawState(made, TS),
): DrawOp[] {
  const ui = fixture.newUi(made);
  ui.cursor = {
    x: shown.cursor ?? 0,
    y: 0,
    visible: shown.cursor !== undefined,
  };
  const sentence = words(shown, CELL, cellOf);
  const dr = new RecordingDrawing(fixture.colors(scheme));
  const merging = shown.merging !== undefined;
  fixture.redraw(dr, ds, {
    prev: merging ? made : null,
    state: merging ? after : (shown.state ?? made),
    dir: 1,
    ui,
    animTime: shown.merging ?? 0,
    flash: shown.flash ?? NO_FLASH,
    ...(sentence === null
      ? {}
      : {
          hint: {
            move: { move: "add", a: 0, b: 0 },
            rung: "test",
            explanation: sentence.text,
            words: sentence,
          },
        }),
  });
  return dr.ops;
}

/** The frames of one draw state, showing `shown` one after another. */
function frames(...shown: readonly Shown[]): DrawOp[][] {
  const ds = fixture.newDrawState(made, TS);
  return shown.map((s) => theFixture(s, DEFAULT_BACKGROUND, ds));
}

const texts = (ops: readonly DrawOp[]) => opsOfKind(ops, "text");
const written = (ops: readonly DrawOp[]) => texts(ops).map((o) => o.text);
/** Where `ops` writes `text`, once. */
const textAt = (ops: readonly DrawOp[], text: string): Point => {
  const found = texts(ops).filter((o) => o.text === text);
  expect(found).toHaveLength(1);
  return { x: found[0].x, y: found[0].y };
};

/** Whether `p` is in `r`, or within `by` of it. */
const within = (p: Point, r: Rect, by = 0): boolean =>
  p.x >= r.x - by && p.x <= r.x + r.w + by && p.y >= r.y - by && p.y <= r.y + r.h + by;

/** The elements of `rects` whose ground `ops` paints: the face inside each
 * one's edge, in a color `of` accepts. */
const grounds = (
  ops: readonly DrawOp[],
  rects: readonly Rect[],
  of: (op: Extract<DrawOp, { op: "rect" }>) => boolean,
): number[] =>
  rects.flatMap((r, i) =>
    opsOfKind(ops, "rect").some(
      (o) => o.x === r.x + 1 && o.y === r.y + 1 && o.w === r.w - 2 && of(o),
    )
      ? [i]
      : [],
  );

/** The boxes repainted: one for every element drawn again. */
const repainted = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "rect").filter((o) => o.color === 0);

describe("a board of cards", () => {
  for (const [name, scheme] of SCHEMES)
    it(`draws the settled board, ${name}`, () => {
      expect(theFixture({}, scheme)).toMatchSnapshot();
    });

  it("writes each number on its card, and the target in its box above", () => {
    const ops = theFixture({});
    expect(written(ops)).toEqual([...VALUES, "952"]);
    for (const [c, value] of VALUES.entries())
      expect(textAt(ops, value)).toEqual(middleOf(LAYOUT.places[c]));
    expect(textAt(ops, "952")).toEqual(middleOf(TARGET));
    expect(TARGET.y + TARGET.h).toBeLessThan(LAYOUT.places[0].y);
  });

  it("writes beneath a made number how it was made, and outlines an empty place", () => {
    const ops = theFixture({ state: after });
    const pot = LAYOUT.places[1];
    for (const t of ["53", "50 + 3"]) expect(within(textAt(ops, t), pot)).toBe(true);
    expect(textAt(ops, "53").y).toBeLessThan(textAt(ops, "50 + 3").y);
    const empty = LAYOUT.places[2];
    expect(texts(ops).filter((o) => within(o, empty))).toEqual([]);
    expect(grounds(ops, LAYOUT.places, () => true)).toEqual([0, 1, 3, 4, 5]);
    expect(
      opsOfKind(ops, "rect").filter(
        (o) => within(o, empty) && within({ x: o.x + o.w, y: o.y + o.h }, empty),
      ),
    ).toHaveLength(4);
  });

  it("repaints only the cards a move changes", () => {
    const [, same, moved] = frames({}, {}, { state: after });
    expect(same).toEqual([]);
    expect(written(moved)).toEqual(["53", "50 + 3"]);
  });

  it("rings and outlines the places a hint marks", () => {
    const ops = theFixture({ ring: [0, 2], outline: [5] });
    const rings = opsOfKind(ops, "ring");
    expect(rings).toHaveLength(2);
    for (const [k, c] of [0, 2].entries()) {
      const o = rings[k];
      expect(middleOf(o)).toEqual(middleOf(LAYOUT.places[c]));
      // In the gap round the card, which is the card's own to repaint.
      expect(o.w).toBeLessThanOrEqual(TS + 2 * LAYOUT.half);
    }
    const sides = ops.filter((o) => paintsWith(o, COL_HINT_OUTLINE));
    expect(sides).toHaveLength(4);
    for (const o of opsOfKind(sides, "rect"))
      expect(within(o, LAYOUT.places[5])).toBe(true);
  });

  it("corners the card the cursor is on, and takes them off", () => {
    const corners = (ops: readonly DrawOp[]) =>
      opsOfKind(ops, "line").filter((o) => o.color === COL_CURSOR);
    const [first, moved, gone] = frames({ cursor: 0 }, { cursor: 4 }, {});
    for (const [ops, c] of [
      [first, 0],
      [moved, 4],
    ] as const) {
      const lines = corners(ops);
      expect(lines).toHaveLength(8);
      for (const o of lines)
        expect(within({ x: o.x1, y: o.y1 }, LAYOUT.places[c])).toBe(true);
    }
    expect(repainted(moved)).toHaveLength(2);
    expect(repainted(gone)).toHaveLength(1);
    expect(corners(gone)).toEqual([]);
  });

  it("slides the emptied card onto the other in a merge, over the board", () => {
    const [, ...flight] = frames(
      {},
      { merging: MERGE_SECONDS * 0.1 },
      { merging: MERGE_SECONDS * 0.5 },
      { merging: MERGE_SECONDS * 0.9 },
      { state: after },
    );
    const landed = flight.pop() as DrawOp[];
    const from = middleOf(LAYOUT.places[2]);
    const into = middleOf(LAYOUT.places[1]);
    const xs = flight.map((ops) => {
      // The board being left, the card in flight out of its place and drawn
      // last, the other card not yet changed.
      expect(written(ops)).toEqual(["25", "50", "7", "8", "1", "3"]);
      return textAt(ops, "3").x;
    });
    expect(xs[0]).toBeLessThan(from.x);
    expect(xs[1]).toBe((from.x + into.x) / 2);
    expect(xs[2]).toBeGreaterThan(into.x);
    expect(xs[2]).toBeLessThan(xs[1]);
    // The frame after paints every place again, over where the card flew.
    expect(written(landed)).toEqual(["25", "53", "50 + 3", "7", "8", "1"]);
  });

  it("holds a step's marks back until the merge is over", () => {
    const mid = theFixture({ merging: MERGE_SECONDS * 0.5, ring: [0] });
    expect(opsOfKind(mid, "ring")).toEqual([]);
  });

  it("flashes the cards the win's sweep has reached", () => {
    const flash: Flash = {
      time: 0.1,
      winning: true,
      win: (step) => (step === 1 ? WIN_BODY : WIN_NONE),
    };
    const ops = theFixture({ flash });
    const lit = (o: DrawOp) => paintsWith(o, winSlot(WIN_BODY));
    const places = grounds(ops, LAYOUT.places, lit);
    expect(places.length).toBeGreaterThan(0);
    expect(places.length).toBeLessThan(6);
  });

  it("reads a merge off two positions, and none off an undo", () => {
    expect(mergeOf("value", made.position, after.position)).toEqual({
      from: 2,
      into: 1,
    });
    expect(mergeOf("value", after.position, made.position)).toBeNull();
    expect(fixture.animLength(made, after, 1, {})).toBe(MERGE_SECONDS);
    expect(fixture.animLength(after, made, -1, {})).toBe(0);
  });

  it("writes its text: the target, then the rows, a made number with its sum", () => {
    expect(fixture.textFormat?.(after)).toBe(
      "Target: 952\n25  53 (50 + 3)  -\n7  8  1\n",
    );
    const five = fixture.newState(fixture.decodeParams("5"), "1,2,3,4,5,1,0,0,0,0=9");
    expect(fixture.textFormat?.(five)).toBe("Target: 9\n1  2  3\n4  5\n");
  });

  it("finds the card a press is on, and walks the cursor along its rows", () => {
    const five = fixture.newState(fixture.decodeParams("5"), "1,2,3,4,5,1,0,0,0,0=9");
    const ds = fixture.newDrawState(five, TS);
    const { places } = cardsLayout({ places: 5, row: 3, target: true, buttons: 0 }, TS);
    const press = (c: number) =>
      fixture.interpretMove(
        five,
        fixture.newUi(five),
        ds,
        { x: places[c].x + 3, y: places[c].y + 3 },
        LEFT_BUTTON,
      );
    // The pot is place 0, so a press on place 4 adds the 5 into it.
    expect(press(4)).toEqual({ move: "add", a: 4, b: 0 });
    expect(press(0)).toBeNull();
    // From the last place of the first row, down keeps to the short last
    // row, on its last place.
    const ui = fixture.newUi(five);
    const step = (button: number) => {
      fixture.interpretMove(five, ui, ds, { x: 0, y: 0 }, button);
      return ui.cursor?.x;
    };
    expect([CURSOR_RIGHT, CURSOR_RIGHT, CURSOR_DOWN].map(step)).toEqual([1, 2, 4]);
    expect(fixture.computeSize(fixture.decodeParams("5"), TS)).toEqual(
      cardsLayout({ places: 5, row: 3, target: true, buttons: 0 }, TS).size,
    );
  });
});

const combined = positionParts("combining", combining);
/** Six numbers to join. */
const SIX = "25,50,3,7,8,1=952";
const dealtSix = combined.newState(combined.decodeParams("6"), SIX);
const PICKING = cardsLayout({ places: 6, row: 3, target: true, buttons: 4 }, TS);

/** What a frame shows of a pick, in the fixture's terms. */
interface PickShown {
  readonly pick?: Picked;
  readonly cursor?: Point;
  readonly ringSign?: number;
  readonly flash?: Flash;
}

function ringOn<E>(kind: MarkKind<E>, element: E) {
  return unshaped(phrase`${mark.as("ring", kind, [element], "the ring")}.`, "callout");
}

function picking(shown: PickShown, scheme: Color = DEFAULT_BACKGROUND): DrawOp[] {
  const ui = combined.newUi(dealtSix);
  PICK.of(ui).pick = shown.pick ?? null;
  ui.cursor = {
    x: shown.cursor?.x ?? 0,
    y: shown.cursor?.y ?? 0,
    visible: shown.cursor !== undefined,
  };
  const dr = new RecordingDrawing(combined.colors(scheme));
  const sentence =
    shown.ringSign === undefined
      ? null
      : ringOn(BUTTON, combining.play.gesture.buttons[shown.ringSign].move);
  combined.redraw(dr, combined.newDrawState(dealtSix, TS), {
    prev: null,
    state: dealtSix,
    dir: 1,
    ui,
    animTime: 0,
    flash: shown.flash ?? NO_FLASH,
    ...(sentence === null
      ? {}
      : {
          hint: {
            move: { move: "add", a: 0, b: 0 },
            rung: "test",
            explanation: sentence.text,
            words: sentence,
          },
        }),
  });
  return dr.ops;
}

/** Whether a ground is a pick's. */
const picked = (o: { rgb: string }): boolean =>
  o.rgb === rgbLabel(highlightWash(DEFAULT_BACKGROUND));

describe("a board of cards with a pick's buttons", () => {
  for (const [name, scheme] of SCHEMES)
    it(`draws the settled board, ${name}`, () => {
      expect(picking({}, scheme)).toMatchSnapshot();
    });

  it("stands the buttons in a row under the numbers, each with its sign", () => {
    const signs = combining.play.gesture.buttons.map((b) => b.sign);
    const ops = picking({});
    for (const [k, sign] of signs.entries())
      expect(textAt(ops, sign)).toEqual(middleOf(PICKING.buttons[k]));
    expect(grounds(ops, PICKING.places, picked)).toEqual([]);
    expect(grounds(ops, PICKING.buttons, picked)).toEqual([]);
  });

  it("lights the picked number", () => {
    const ops = picking({ pick: { at: 3, button: null } });
    expect(grounds(ops, PICKING.places, picked)).toEqual([3]);
    expect(grounds(ops, PICKING.buttons, picked)).toEqual([]);
  });

  it("lights the chosen button, and dims the numbers it cannot join", () => {
    const ops = picking({ pick: { at: 3, button: 3 } });
    expect(grounds(ops, PICKING.places, picked)).toEqual([3]);
    expect(grounds(ops, PICKING.buttons, picked)).toEqual([3]);
    const color = (t: string) => texts(ops).find((o) => o.text === t)?.color;
    // 7 ÷ joins only the 1: the rest are dimmed.
    expect(color("1")).toBe(color("7"));
    for (const n of ["25", "50", "3", "8"]) expect(color(n)).not.toBe(color("7"));
  });

  it("corners the button the cursor is on", () => {
    const lines = opsOfKind(picking({ cursor: { x: 2, y: 1 } }), "line").filter(
      (o) => o.color === COL_CURSOR,
    );
    expect(lines).toHaveLength(8);
    const b = PICKING.buttons[2];
    const reach = Math.floor(Math.min(b.w, b.h) / 2);
    for (const o of lines)
      expect(within({ x: o.x1, y: o.y1 }, b, reach - b.h / 2)).toBe(true);
  });

  it("rings the button a hint names", () => {
    const rings = opsOfKind(picking({ ringSign: 1 }), "ring");
    expect(rings).toHaveLength(1);
    expect(within(middleOf(rings[0]), PICKING.buttons[1])).toBe(true);
    expect(rings[0].w).toBeLessThanOrEqual(PICKING.buttons[1].w + 2 * PICKING.half);
  });

  it("carries the win flash on to the buttons", () => {
    const ops = picking({
      flash: {
        time: 0.1,
        winning: true,
        win: (step) => (step % 2 === 0 ? WIN_BODY : WIN_NONE),
      },
    });
    const lit = (o: DrawOp) => paintsWith(o, winSlot(WIN_BODY));
    const buttons = grounds(ops, PICKING.buttons, lit);
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.length).toBeLessThan(4);
  });
});
