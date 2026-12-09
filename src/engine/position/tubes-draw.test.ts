/**
 * A planning game's board of tubes, drawn: on the `tubing` fixture, in both
 * schemes: the settled board, the cursor's bar, a run lifted out of its tube,
 * a run dragged, a pour in flight, a hint's rings and stripes, and the win
 * flash. The frames are snapshots, first recorded op for op equal to the
 * hand-written Ball Sort's, which this was held to until Ball Sort was flipped.
 */

import { describe, expect, it } from "vitest";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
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
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { positionParts } from "./game.ts";
import { POUR_SECONDS, tubesColors } from "./tubes-draw.ts";
import { tubeAt, tubesSize } from "./tubes-layout.ts";

const fixture = positionParts("tubing", tubing);
const TS = 36;
const PARAMS = "5h4e1";
const DESC = "caae,dada,ecbc,bdbe,debc,";
const W = 6;

const made = fixture.newState(fixture.decodeParams(PARAMS), DESC);
/** The same board a pour on: tube 2's top ball into 5. */
const after = fixture.executeMove(made, { move: "pour", f: 2, t: 3 * W + 5 });

interface Shown {
  readonly cursor?: number;
  readonly held?: number;
  readonly dragged?: { readonly from: number; readonly at: Point };
  readonly flash?: Flash;
  readonly pouring?: number;
  /** Cells the hint rings (the run, and the slots it lands in) and stripes. */
  readonly marks?: {
    readonly ring: readonly number[];
    readonly stripes: readonly number[];
  };
}

/** The cell of the top ball of tube `t` on the fixture's board. */
const topOf = (t: number): number => {
  for (let y = 0; y < 4; y++) if (made.position.ball[y * W + t] !== 0) return y * W + t;
  throw new Error("an empty tube");
};

function words<E>(
  { marks }: Shown,
  kind: MarkKind<E>,
  place: (c: number) => E,
): Sentence | null {
  if (marks === undefined) return null;
  return unshaped(
    phrase`${mark.as("ring", kind, marks.ring.map(place), "the ring")} beside ${mark.as("stripes", kind, marks.stripes.map(place), "the stripes")}.`,
    "callout",
  );
}

const at = (c: number): Point => ({ x: c % W, y: Math.floor(c / W) });

function theFixture(shown: Shown, scheme: Color, ds = fixture.newDrawState(made, TS)) {
  const ui = fixture.newUi(made);
  ui.cursor = { x: shown.cursor ?? 0, y: 0, visible: shown.cursor !== undefined };
  ui.lifted =
    shown.dragged !== undefined
      ? {
          from: topOf(shown.dragged.from),
          dragged: true,
          pointer: shown.dragged.at,
          again: false,
        }
      : shown.held === undefined
        ? null
        : { from: topOf(shown.held), dragged: false, pointer: null, again: false };
  const sentence = words(shown, CELL, at);
  const dr = new RecordingDrawing(fixture.colors(scheme));
  const pouring = shown.pouring !== undefined;
  fixture.redraw(dr, ds, {
    prev: pouring ? made : null,
    state: pouring ? after : made,
    dir: 1,
    ui,
    animTime: shown.pouring ?? 0,
    flash: shown.flash ?? NO_FLASH,
    ...(sentence === null
      ? {}
      : {
          hint: {
            move: { move: "pour", f: 0, t: 0 },
            rung: "test",
            explanation: sentence.text,
            words: sentence,
          },
        }),
  });
  return dr.ops;
}

const SCENES: Record<string, readonly Shown[]> = {
  "a settled board": [{}, {}],
  "the cursor on a tube, and on another": [{ cursor: 0 }, { cursor: 4 }, {}],
  "a run lifted out of its tube, and put down": [
    { cursor: 3, held: 3 },
    { held: 1 },
    {},
  ],
  "a run dragged over the board": [
    { dragged: { from: 0, at: { x: 120, y: 60 } } },
    { dragged: { from: 0, at: { x: 124, y: 64 } } },
    {},
  ],
  "a pour in flight": [
    { pouring: POUR_SECONDS * 0.1 },
    { pouring: POUR_SECONDS * 0.5 },
    { pouring: POUR_SECONDS * 0.9 },
    {},
  ],
  "the win flash": [
    {
      flash: {
        time: 0.1,
        winning: true,
        win: (step) => (step === 2 ? WIN_BODY : WIN_NONE),
      },
    },
  ],
};

describe("a board of tubes", () => {
  for (const [scene, frames] of Object.entries(SCENES))
    for (const [name, scheme] of [
      ["light", DEFAULT_BACKGROUND],
      ["dark", [0.12, 0.12, 0.12] as Color],
    ] as const)
      it(`draws ${scene}, ${name}`, () => {
        const ds = fixture.newDrawState(made, TS);
        expect(frames.map((frame) => theFixture(frame, scheme, ds))).toMatchSnapshot();
      });

  it("sizes the board by the tubes' layout", () => {
    expect(tubesSize(made.board, TS)).toMatchSnapshot();
  });

  it("shows a run the pointer has not taken out of its tube as lifted in it", () => {
    const inside = tubeAt(made.board, TS, 3).inside;
    const pointer = { x: inside.x + 5, y: inside.y + 5 };
    expect(
      theFixture({ dragged: { from: 3, at: pointer } }, DEFAULT_BACKGROUND),
    ).toEqual(theFixture({ held: 3 }, DEFAULT_BACKGROUND));
  });

  it("shares Ball Sort's palette", () => {
    // To six places: the last digits of a computed color differ between
    // platforms' math libraries.
    const rounded = JSON.parse(
      JSON.stringify(tubesColors(DEFAULT_BACKGROUND), (_k, v) =>
        typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v,
      ),
    );
    expect(rounded).toMatchSnapshot();
  });

  it("stands the tubes in a row, or rows reflowed to the width", () => {
    expect([0, 1, 2, 3, 4, 5].map((t) => tubeAt(made.board, TS, t))).toMatchSnapshot();
  });

  it("rings the run and the slots it lands in", () => {
    // Tube 2's top ball is cell 2, and it lands in the lowest slot of tube 5.
    const shown: Shown = { marks: { ring: [2, 3 * W + 5], stripes: [] } };
    expect(theFixture(shown, DEFAULT_BACKGROUND)).toMatchSnapshot();
    expect(opsOfKind(theFixture(shown, DEFAULT_BACKGROUND), "ring")).toHaveLength(2);
  });

  it("repaints only the tubes a move changes", () => {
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
    expect(opsOfKind(paint(after), "clip")).toHaveLength(2);
  });
});

describe("a board of tubes' text", () => {
  it("is each slot's value, the first tube's bottom ball last in its column", () => {
    expect(fixture.textFormat(made)).toMatchSnapshot();
  });
});
