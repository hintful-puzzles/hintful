/**
 * A list board drawn as `cards`, on the `summing` fixture: the places and
 * target, the merge, the cursor, a hint's marks and the win flash as
 * snapshots, in both schemes; the layout a press reads, the text format and
 * the merge read off two positions. With a `pick`'s buttons, on the
 * `combining` fixture, as snapshots: its operators, the pick lit, and the
 * numbers it cannot join dimmed. Each was held op for op to the hand-written
 * Numgame's before its flip.
 */

import { describe, expect, it } from "vitest";
import * as combining from "../../generated/engine/testing/fixtures/combining/combining.compiled.ts";
import * as summing from "../../generated/engine/testing/fixtures/summing/summing.compiled.ts";
import { CELL, type MarkKind, mark, phrase, unshaped } from "../contract/hint-words.ts";
import type { Color, Point } from "../contract/types.ts";
import { CURSOR_DOWN, CURSOR_RIGHT, LEFT_BUTTON } from "../input/pointer.ts";
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import { type DrawOp, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { MERGE_SECONDS, mergeOf } from "./cards-draw.ts";
import { cardsLayout } from "./cards-layout.ts";
import { positionParts } from "./game.ts";
import { BUTTON, type Picked } from "./pick-input.ts";

const fixture = positionParts("summing", summing);
const TS = 64;
/** Six numbers, the pot on the 50, and a target. */
const DESC = "25,50,3,7,8,1,0,1,0,0,0,0=952";
const made = fixture.newState(fixture.decodeParams("6"), DESC);
/** The 3 added into the pot, the 50: it reads 53, made of 50 + 3. */
const after = fixture.executeMove(made, { move: "add", a: 2, b: 1 });

const DARK: Color = [0.12, 0.12, 0.12];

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

describe("a board of cards", () => {
  const SCENES: Record<string, readonly Shown[]> = {
    "a settled board": [{}, {}],
    "a hint's ring and outline": [{ ring: [0, 2], outline: [5] }],
    "the cursor, moved": [{ cursor: 0 }, { cursor: 4 }, {}],
    "a merge in flight": [
      { merging: MERGE_SECONDS * 0.1 },
      { merging: MERGE_SECONDS * 0.5 },
      { merging: MERGE_SECONDS * 0.9 },
      { state: after },
    ],
    "the win flash": [
      {
        flash: {
          time: 0.1,
          winning: true,
          win: (step) => (step === 1 ? WIN_BODY : WIN_NONE),
        },
      },
    ],
  };
  for (const [scene, frames] of Object.entries(SCENES))
    for (const [name, scheme] of [
      ["light", DEFAULT_BACKGROUND],
      ["dark", DARK],
    ] as const)
      it(`draws ${scene}, ${name}`, () => {
        const ds = fixture.newDrawState(made, TS);
        expect(frames.map((frame) => theFixture(frame, scheme, ds))).toMatchSnapshot();
      });

  it("repaints only the cards a move changes", () => {
    const ds = fixture.newDrawState(made, TS);
    theFixture({}, DEFAULT_BACKGROUND, ds);
    expect(theFixture({}, DEFAULT_BACKGROUND, ds)).toEqual([]);
    const texts = theFixture({ state: after }, DEFAULT_BACKGROUND, ds)
      .filter((o) => o.op === "text")
      .map((o) => o.text);
    expect(texts).toEqual(["53", "50 + 3"]);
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

function picking(shown: PickShown): DrawOp[] {
  const ui = combined.newUi(dealtSix);
  ui.pick = shown.pick ?? null;
  ui.cursor = {
    x: shown.cursor?.x ?? 0,
    y: shown.cursor?.y ?? 0,
    visible: shown.cursor !== undefined,
  };
  const dr = new RecordingDrawing(combined.colors(DEFAULT_BACKGROUND));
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

describe("a board of cards with a pick's buttons", () => {
  for (const [name, shown] of [
    ["dealtSix numbers and the buttons", {}],
    ["a picked number", { pick: { at: 3, button: null } }],
    // 7 ÷ joins only the 1: the rest are dimmed.
    [
      "a chosen button, and the numbers it cannot join dimmed",
      { pick: { at: 3, button: 3 } },
    ],
    ["the cursor on a button", { cursor: { x: 2, y: 1 } }],
    ["a hint's ring on a button", { ringSign: 1 }],
    [
      "the win flash over the buttons",
      {
        flash: {
          time: 0.1,
          winning: true,
          win: (step: number) => (step === 2 ? WIN_BODY : WIN_NONE),
        },
      },
    ],
  ] as const)
    it(`draws ${name}`, () => {
      expect(picking(shown)).toMatchSnapshot();
    });

  it("dims the numbers a chosen button cannot join with the picked one", () => {
    const ours = picking({ pick: { at: 3, button: 3 } });
    const texts = ours.filter((o) => o.op === "text").map((o) => [o.text, o.color]);
    const color = (t: string) => texts.find(([x]) => x === t)?.[1];
    // The 1 joins the 7 (7 ÷ 1), and the 7 is the pick; the others are dimmed.
    expect(color("1")).toBe(color("7"));
    for (const n of ["25", "50", "3", "8"]) expect(color(n)).not.toBe(color("7"));
  });
});
