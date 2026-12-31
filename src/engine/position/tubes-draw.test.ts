/**
 * A planning game's board of tubes, drawn: on the `tubing` fixture, what each
 * frame shows as assertions on its ops, and the settled board whole, in both
 * schemes, for what no assertion names.
 */

import { describe, expect, it } from "vitest";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { FREE } from "../color/colors.ts";
import { HELD } from "../color/palette.ts";
import { COL_BACKGROUND, COL_CURSOR } from "../color/roles.ts";
import {
  CELL,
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
import { LIFT } from "./carry-input.ts";
import { positionParts } from "./game.ts";
import { POUR_SECONDS } from "./tubes-draw.ts";
import { slotRect, tubeAt, tubesSize } from "./tubes-layout.ts";

const fixture = positionParts("tubing", tubing);
const TS = 36;
const PARAMS = "5h4e1";
const DESC = "caae,dada,ecbc,bdbe,debc,";
const W = 6;
const H = 4;
const TUBES = [0, 1, 2, 3, 4, 5];

const made = fixture.newState(fixture.decodeParams(PARAMS), DESC);
/** The same board a pour on: tube 2's top ball into 5. */
const after = fixture.executeMove(made, { move: "pour", f: 2, t: 3 * W + 5 });

interface Shown {
  readonly state?: typeof made;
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
  for (let y = 0; y < H; y++) if (made.position.ball[y * W + t] !== 0) return y * W + t;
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

function theFixture(
  shown: Shown,
  scheme: Color = DEFAULT_BACKGROUND,
  ds = fixture.newDrawState(made, TS),
): DrawOp[] {
  const ui = fixture.newUi(made);
  ui.cursor = { x: shown.cursor ?? 0, y: 0, visible: shown.cursor !== undefined };
  LIFT.of(ui).lifted =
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
    state: pouring ? after : (shown.state ?? made),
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

/** The frames of one draw state, showing `shown` one after another. */
function frames(...shown: readonly Shown[]): DrawOp[][] {
  const ds = fixture.newDrawState(made, TS);
  return shown.map((s) => theFixture(s, DEFAULT_BACKGROUND, ds));
}

const region = (t: number): Rect => tubeAt(made.board, TS, t).region;
const inside = (t: number): Rect => tubeAt(made.board, TS, t).inside;

/** The middle of the slot at row `y` of tube `t`. */
const slotMiddle = (t: number, y: number): Point => {
  const r = slotRect(made.board, TS, y * W + t);
  return { x: r.x + TS / 2, y: r.y + TS / 2 };
};

const BALL_LABELS = FREE.map(rgbLabel);

interface Ball extends Point {
  /** The ball's color, as the board's value. */
  readonly v: number;
}

/** The balls among `ops`: a large disc in one of the colors a ball may be. */
const balls = (ops: readonly DrawOp[]): Ball[] =>
  opsOfKind(ops, "circle")
    .filter((o) => o.r > TS / 4 && BALL_LABELS.includes(o.fillRgb))
    .map((o) => ({ x: o.cx, y: o.cy, v: BALL_LABELS.indexOf(o.fillRgb) + 1 }));

/** The balls `state` holds in tube `t`, each in its slot, `up` pixels above
 * it where row `y` is in `lifted`. */
function standing(
  state: typeof made,
  t: number,
  lifted: readonly number[] = [],
  up = 0,
): Ball[] {
  const out: Ball[] = [];
  for (let y = 0; y < H; y++) {
    const v = state.position.ball[y * W + t];
    if (v === 0) continue;
    const m = slotMiddle(t, y);
    out.push({ x: m.x, y: m.y - (lifted.includes(y) ? up : 0), v });
  }
  return out;
}

/** The rings round a ball of the run picked up. */
const heldRings = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "circle").filter((o) => o.fillRgb === rgbLabel(HELD));

const bars = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "rect").filter((o) => o.color === COL_CURSOR);

/** Whether `ops` begins by painting the whole board over. */
const paintsAll = (ops: readonly DrawOp[]): boolean => {
  const size = tubesSize(made.board, TS);
  const [first] = ops;
  return (
    first?.op === "rect" &&
    first.color === COL_BACKGROUND &&
    first.w === size.w &&
    first.h === size.h
  );
};

/** How many tubes `ops` repaints. */
const repainted = (ops: readonly DrawOp[]): number => opsOfKind(ops, "clip").length;

describe("a board of tubes", () => {
  for (const [name, scheme] of [
    ["light", DEFAULT_BACKGROUND],
    ["dark", [0.12, 0.12, 0.12] as Color],
  ] as const)
    it(`draws the settled board, ${name}`, () => {
      expect(theFixture({}, scheme)).toMatchSnapshot();
    });

  it("stands each ball in its slot, in its color", () => {
    const ops = theFixture({});
    for (const t of TUBES)
      expect(balls(clippedTo(ops, region(t)))).toEqual(standing(made, t));
    expect(heldRings(ops)).toEqual([]);
    expect(bars(ops)).toEqual([]);
  });

  it("tells each color by a symbol of its own", () => {
    const ops = theFixture({});
    /** What is drawn on a ball after its disc, about its middle. */
    const symbol = (b: Ball): string => {
      const near = (p: readonly [number, number]) =>
        Math.abs(p[0] - b.x) < TS / 4 && Math.abs(p[1] - b.y) < TS / 4;
      return JSON.stringify(
        ops.flatMap((o) => {
          if (o.op === "polygon" && o.points.every(near))
            return [String(o.points.map(([x, y]) => [x - b.x, y - b.y]))];
          if (o.op === "circle" && o.cx === b.x && o.cy === b.y && o.r <= TS / 4)
            return [String(o.r)];
          return [];
        }),
      );
    };
    const byColor = new Map(balls(ops).map((b) => [b.v, symbol(b)]));
    expect(byColor.size).toBe(5);
    expect([...byColor.values()]).not.toContain("[]");
    expect(new Set(byColor.values()).size).toBe(5);
  });

  it("puts a bar under the tube the cursor is on, and takes it off", () => {
    const [first, moved, gone] = frames({ cursor: 0 }, { cursor: 4 }, {});
    for (const [ops, t] of [
      [first, 0],
      [moved, 4],
    ] as const) {
      const [bar, ...rest] = bars(ops);
      expect(rest).toEqual([]);
      expect(bar.x).toBe(inside(t).x);
      expect(bar.y).toBeGreaterThanOrEqual(inside(t).y + inside(t).h);
    }
    // The tube left is repainted, without one.
    expect(repainted(moved)).toBe(2);
    expect(repainted(gone)).toBe(1);
    expect(bars(gone)).toEqual([]);
  });

  it("lifts a held run out of its tube, ringed, and puts it back", () => {
    // Tube 1's run is its top ball, in the mouth.
    const [up, down] = frames({ held: 1 }, {});
    const lifted = balls(clippedTo(up, region(1)));
    const rest = standing(made, 1);
    expect(lifted[0].y).toBeLessThan(inside(1).y);
    expect(lifted).toEqual(standing(made, 1, [0], rest[0].y - lifted[0].y));
    expect(heldRings(up).map((o) => [o.cx, o.cy])).toEqual([
      [lifted[0].x, lifted[0].y],
    ]);
    expect(repainted(down)).toBe(1);
    expect(balls(down)).toEqual(rest);
    expect(heldRings(down)).toEqual([]);
  });

  it("lifts a whole run of one color together", () => {
    // Tube 0 starts c, a, a, e: from its second ball down the run is two.
    const from = W + 0;
    const ds = fixture.newDrawState(made, TS);
    const state = {
      ...made,
      position: { ball: made.position.ball.slice() },
    };
    state.position.ball[0] = 0;
    const ui = fixture.newUi(state);
    LIFT.of(ui).lifted = { from, dragged: false, pointer: null, again: false };
    const dr = new RecordingDrawing(fixture.colors(DEFAULT_BACKGROUND));
    fixture.redraw(dr, ds, {
      prev: null,
      state,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    expect(heldRings(dr.ops)).toHaveLength(2);
  });

  it("shows a run the pointer has not taken out of its tube as lifted in it", () => {
    const pointer = { x: inside(3).x + 5, y: inside(3).y + 5 };
    expect(theFixture({ dragged: { from: 3, at: pointer } })).toEqual(
      theFixture({ held: 3 }),
    );
  });

  it("hangs a dragged run from the pointer, over the board", () => {
    const [first, moved, down] = frames(
      { dragged: { from: 0, at: { x: 120, y: 60 } } },
      { dragged: { from: 0, at: { x: 124, y: 64 } } },
      {},
    );
    const top = standing(made, 0)[0];
    for (const [ops, p] of [
      [first, { x: 120, y: 60 }],
      [moved, { x: 124, y: 64 }],
    ] as const) {
      expect(paintsAll(ops)).toBe(true);
      // Drawn last, so over every tube; its slot is left empty.
      const all = balls(ops);
      expect(all.at(-1)).toEqual({ x: p.x, y: p.y, v: top.v });
      expect(balls(clippedTo(ops, region(0)))).toEqual(standing(made, 0).slice(1));
    }
    expect(paintsAll(down)).toBe(true);
    expect(balls(down)).toEqual(balls(theFixture({})));
  });

  it("flies a poured ball from its tube, over the mouths, into the other", () => {
    const [start, middle, end, down] = frames(
      { pouring: POUR_SECONDS * 0.1 },
      { pouring: POUR_SECONDS * 0.5 },
      { pouring: POUR_SECONDS * 0.9 },
      { state: after },
    );
    const from = standing(made, 2)[0];
    const path = [start, middle, end].map((ops) => {
      expect(paintsAll(ops)).toBe(true);
      // Out of the tube it left, and not yet in the one it reaches.
      expect(balls(clippedTo(ops, region(2)))).toEqual(standing(made, 2).slice(1));
      expect(balls(clippedTo(ops, region(5)))).toEqual(standing(made, 5));
      const flying = balls(ops).at(-1);
      expect(flying?.v).toBe(from.v);
      return flying as Ball;
    });
    // Tube 5 stands right under tube 2: up over the mouth, down the gap
    // beside the tube, toward the board's middle, and down into the slot.
    const to = slotMiddle(5, 3);
    expect(to.x).toBe(from.x);
    expect(path[0].y).toBeLessThan(inside(2).y);
    expect(path[1].x).toBe(from.x - 0.75 * TS);
    expect(path[2].x).toBe(to.x);
    expect(path[2].y).toBeGreaterThan(inside(5).y);
    expect(path[2].y).toBeLessThan(to.y);
    expect(paintsAll(down)).toBe(true);
    for (const t of TUBES)
      expect(balls(clippedTo(down, region(t)))).toEqual(standing(after, t));
  });

  it("flashes the inside of the tubes the win's sweep has reached", () => {
    const ops = theFixture({
      flash: {
        time: 0.1,
        winning: true,
        win: (step) => (step === 2 ? WIN_BODY : WIN_NONE),
      },
    });
    const flash = winSlot(WIN_BODY);
    const lit = TUBES.filter((t) =>
      clippedTo(ops, region(t)).some((o) => paintsWith(o, flash)),
    );
    expect(lit).toEqual([2]);
  });

  it("rings the run and the slot it lands in", () => {
    // Tube 2's top ball is cell 2, and it lands in the lowest slot of tube 5.
    const ops = theFixture({ marks: { ring: [2, 3 * W + 5], stripes: [] } });
    const rings = opsOfKind(ops, "ring");
    expect(rings.map((o) => [o.x + o.w / 2, o.y + o.h / 2])).toEqual(
      [slotMiddle(2, 0), slotMiddle(5, 3)].map((m) => [m.x, m.y]),
    );
    for (const o of rings) expect(Math.max(o.w, o.h)).toBeLessThanOrEqual(TS);
  });

  it("rings two slots that touch as one", () => {
    const rings = opsOfKind(
      theFixture({ marks: { ring: [2, W + 2], stripes: [] } }),
      "ring",
    );
    expect(rings).toHaveLength(1);
    expect(rings[0].y + rings[0].h / 2).toBe(slotMiddle(2, 0).y + TS / 2);
  });

  it("stripes the slots a hint stripes, inside their glass", () => {
    const hatches = opsOfKind(
      theFixture({ marks: { ring: [], stripes: [1, 3 * W + 4] } }),
      "hatch",
    );
    expect(hatches).toHaveLength(2);
    for (const [k, t, y] of [
      [0, 1, 0],
      [1, 4, 3],
    ] as const) {
      const slot = slotRect(made.board, TS, y * W + t);
      const h = hatches[k];
      expect(h.x).toBeGreaterThan(slot.x);
      expect(h.x + h.w).toBeLessThan(slot.x + slot.w);
      expect(h.y).toBe(slot.y);
      // The lowest slot's stripes stop short of the glass's round bottom.
      if (y === H - 1) expect(h.y + h.h).toBeLessThan(slot.y + slot.h);
      else expect(h.h).toBe(slot.h);
    }
  });

  it("repaints only the tubes a move changes", () => {
    const [, same, poured] = frames({}, {}, { state: after });
    expect(same).toEqual([]);
    expect(repainted(poured)).toBe(2);
  });

  it("sizes the board by the tubes' layout", () => {
    expect(tubesSize(made.board, TS)).toMatchInlineSnapshot(`
      {
        "h": 432,
        "w": 198,
      }
    `);
  });
});

describe("a board of tubes' text", () => {
  it("is each slot's value, the first tube's bottom ball last in its column", () => {
    expect(fixture.textFormat(made)).toMatchInlineSnapshot(`
      "eacec.
      adbbb.
      aacde.
      cdebd."
    `);
  });
});
