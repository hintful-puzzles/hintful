/**
 * A pile of sticks, on the `piling` fixture: its desc and the piles it
 * refuses, the deal that piles them, where a press lands, the keys, the marks
 * between sticks and the pull of a chain, and how the pile is drawn.
 */

import { describe, expect, it } from "vitest";
import * as piling from "../../generated/engine/testing/fixtures/piling/piling.compiled.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import {
  DESC_HIDDEN_ORDER,
  DESC_OUT_OF_RANGE,
  loadDesc,
} from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import { CELL, mark, phrase, unshaped, whole } from "../contract/hint-words.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import type { PositionMove } from "./board.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { LEAVE_TIME } from "./path-draw.ts";
import { piledStart } from "./pile-deal.ts";
import {
  crossingOf,
  pileReadable,
  pointAlong,
  STICKS_SIDE,
  sticksOf,
} from "./sticks.ts";
import { arrowTo, shownAt, sticksLayout } from "./sticks-draw.ts";
import { knotOutline, waitLine } from "./wait-draw.ts";

const game = positionParts("piling", piling);
const TS = game.preferredTileSize;
const draw = piling.play.draw.sticks;
type Move = PositionMove<piling.Move>;

/** Stick 0 lies across the square, stick 1 across it and on top, and stick
 * 2 apart from both, in a corner. */
const DESC = "100,500,900,500;500,100,500,900;100,150,300,350";
const start = () => game.newState(game.decodeParams("3"), DESC);
const played = (...moves: Move[]) => moves.reduce(game.executeMove, start());
const take = (a: number): Move => ({ move: "take", a });
const layout = sticksLayout(draw, 3, TS);
/** The pixel a point of the square is drawn at. */
const pixel = (x: number, y: number): Point => layout.pixel({ x, y });

describe("a pile's desc", () => {
  it("lists each stick's ends, from the bottom up, and writes them back", () => {
    const s = start();
    expect(Array.from(s.position.x2)).toEqual([900, 500, 300]);
    expect(Array.from(s.position.present)).toEqual([1, 1, 1]);
    expect(
      encodePosition(piling.play.id, s.board.w, { ...s.board, position: s.position }),
    ).toBe(DESC);
  });

  it.each([
    ["an end on another stick", "100,500,900,500;500,500,500,900"],
    ["two sticks along each other", "100,500,600,500;400,500,900,500"],
    ["a stick of no length", "100,500,900,500;300,300,300,300"],
  ])("is refused for %s, which hides the order", (_, desc) => {
    expect(loadDesc(game, game.decodeParams("2"), desc)).toEqual({
      ok: false,
      error: DESC_HIDDEN_ORDER,
    });
  });

  it("is refused for an end off the square", () => {
    expect(loadDesc(game, game.decodeParams("2"), "100,500,1001,500;1,1,2,2")).toEqual({
      ok: false,
      error: DESC_OUT_OF_RANGE,
    });
  });
});

describe("the pile a deal lays", () => {
  const seeds = Array.from({ length: 12 }, (_, k) => `pile-${k}`);
  it.each(seeds)(
    "can be read, and keeps its crossings clear of the ends (%s)",
    (seed) => {
      const n = 12;
      const position = piledStart(piling.start, n, randomNew(seed));
      const sticks = sticksOf(position, draw.ends);
      expect(pileReadable(sticks)).toBe(true);
      const tile = STICKS_SIDE / layout.extent;
      let crossings = 0;
      for (const [i, s] of sticks.entries())
        for (const t of sticks.slice(i + 1)) {
          const c = crossingOf(s, t);
          if (c === null) continue;
          crossings++;
          expect(c.sine).toBeGreaterThanOrEqual(Math.sin((20 * Math.PI) / 180) - 1e-9);
          const len = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
          expect(Math.min(c.along, 1 - c.along) * len).toBeGreaterThan(0.25 * tile);
        }
      // A pile of twelve whose sticks never cross would test no crossing.
      expect(crossings).toBeGreaterThan(0);
    },
  );
});

describe("a press on the pile", () => {
  /** The move a press and release at `p` make. */
  function tap(p: Point, s = start()) {
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    const down = game.interpretMove(s, ui, ds, p, LEFT_BUTTON);
    return down === null ? null : game.interpretMove(s, ui, ds, p, LEFT_RELEASE);
  }

  it("takes the stick on top where two cross", () => {
    expect(tap(pixel(500, 500))).toEqual(take(1));
  });

  it("takes the stick below along it, away from the crossing", () => {
    expect(tap(pixel(200, 500))).toEqual({ move: "stuck", a: 0 });
    expect(tap(pixel(200, 500), played(take(1)))).toEqual(take(0));
  });

  it("takes a stick a little way off it, and none farther", () => {
    const near = pixel(200, 500);
    expect(tap({ x: near.x, y: near.y + layout.width })).toEqual({
      move: "stuck",
      a: 0,
    });
    expect(tap(pixel(800, 200))).toBeNull();
  });

  it("lands, for a hint, on the stick it is aimed at", () => {
    const s = start();
    const { geometry } = game.targetVerbs ?? { geometry: null };
    if (geometry === null) throw new Error("no geometry");
    const ds = game.newDrawState(s, TS);
    const ui = game.newUi(s) as { cursor: { x: number; y: number; visible: boolean } };
    for (const i of [0, 1, 2]) {
      const p = geometry.pointAt(s, ds, { x: i, y: 0 }, ui);
      expect(geometry.pointerTarget(s, ds, p, ui)).toEqual({ x: i, y: 0 });
    }
  });
});

describe("the keys on a pile", () => {
  function keys(s = start()) {
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    return {
      ui,
      press: (button: number) => game.interpretMove(s, ui, ds, { x: 0, y: 0 }, button),
    };
  }

  it("step by an arrow to the nearest stick that way", () => {
    const { ui, press } = keys();
    // Stick 1's cursor shows right of stick 0's, as a grid's cursor
    // moves on the press that shows it.
    expect(press(CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(ui.cursor).toMatchObject({ x: 1, visible: true });
    // Stick 0 shows most left of stick 1, below stick 2.
    ui.cursor = { x: 2, y: 0, visible: true };
    expect(press(CURSOR_DOWN)).toBe(UI_UPDATE);
    expect(ui.cursor.x).toBe(0);
  });

  it("reach every stick of a dealt pile from any stick, by the arrows alone", () => {
    // Tab never reaches a game (it leaves the board), so the arrows are the
    // only way to every stick. Measured 2026-12-20 on 1,800 of Mikado's
    // piles, of 10 to 30 sticks, whole and with sticks gone: none had a
    // stick out of reach. Here, piles of 20 with every third stick gone too.
    const arrows = [CURSOR_UP, CURSOR_DOWN, CURSOR_LEFT, CURSOR_RIGHT];
    let walks = 0;
    for (let k = 0; k < 6; k++) {
      const position = piledStart(piling.start, 20, randomNew(`arrows-${k}`));
      const desc = encodePosition(piling.play.id, 20, { ...start().board, position });
      const whole = game.newState(game.decodeParams("20"), desc);
      const gone = whole.position.present.map((v, i) => (i % 3 === 0 ? 0 : v));
      const thinned = { ...whole, position: { ...whole.position, present: gone } };
      for (const s of [whole, thinned]) {
        const on = [...s.position.present.keys()].filter((i) => s.position.present[i]);
        for (const from of on) {
          const seen = new Set([from]);
          for (const at of seen)
            for (const arrow of arrows) {
              const { ui, press } = keys(s);
              ui.cursor = { x: at, y: 0, visible: true };
              press(arrow);
              seen.add(ui.cursor.x);
            }
          expect([...seen].sort((a, b) => a - b)).toEqual(on);
          walks++;
        }
      }
    }
    expect(walks).toBe(6 * (20 + 13));
  });

  it("take the stick at the cursor with Enter", () => {
    const { ui, press } = keys();
    ui.cursor = { x: 1, y: 0, visible: true };
    expect(press(CURSOR_SELECT)).toEqual(take(1));
  });
});

describe("marks between sticks", () => {
  const wait = (w: number, on: number) => ({ wait: w, on });

  it("are made by a drag of the right button from one stick to another", () => {
    const s = start();
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    game.interpretMove(s, ui, ds, pixel(200, 500), RIGHT_BUTTON);
    expect(game.interpretMove(s, ui, ds, pixel(500, 200), RIGHT_DRAG)).toBe(UI_UPDATE);
    expect(game.interpretMove(s, ui, ds, pixel(500, 200), RIGHT_RELEASE)).toEqual(
      wait(1, 2),
    );
  });

  it("are mistakes where the second stick is not on the first", () => {
    expect(game.mistakes?.find?.(played(wait(1, 2)))).toEqual([]);
    expect(game.mistakes?.find?.(played(wait(2, 1), wait(1, 3)))).toEqual([
      wait(1, 3),
      wait(2, 1),
    ]);
  });

  it("take the chain with the stick pressed, the stick on top first", () => {
    const s = played(wait(1, 2));
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    game.interpretMove(s, ui, ds, pixel(200, 500), LEFT_BUTTON);
    expect(game.interpretMove(s, ui, ds, pixel(200, 500), LEFT_RELEASE)).toEqual({
      line: [take(1), take(0)],
    });
  });

  it("leave the sticks left counted", () => {
    const s = played(take(2));
    expect(statusAt(game, s, game.newUi(s))).toContain("Sticks left: 2");
  });
});

describe("a mark's arrow", () => {
  it("is drawn from every stick to each one on it, however near its knot", () => {
    let near = 0;
    let marks = 0;
    for (let k = 0; k < 12; k++) {
      const n = 15;
      const sticks = sticksOf(
        piledStart(piling.start, n, randomNew(`near-${k}`)),
        draw.ends,
      );
      const on = sticks.map(() => 1);
      const pile = sticksLayout(draw, n, TS);
      for (const [i, s] of sticks.entries())
        for (const t of sticks.slice(i + 1)) {
          if (crossingOf(s, t) === null) continue;
          marks++;
          const at = pile.pixel(shownAt(sticks, on, i));
          const line = arrowTo({ layout: pile, ts: TS }, "mark", at, t, 0);
          if (line === null) throw new Error(`no arrow on pile ${k}, stick ${i}`);
          const { tail, tip } = line.segment;
          expect(Math.hypot(tip.x - tail.x, tip.y - tail.y)).toBeGreaterThan(0.5);
          // Its tip is at the stick it names.
          const tipOff = Math.min(
            ...Array.from({ length: 201 }, (_, m) => {
              const p = pile.pixel(pointAlong(t, m / 200));
              return Math.hypot(p.x - tip.x, p.y - tip.y);
            }),
          );
          expect(tipOff).toBeLessThan(pile.width + TS / 4);
          const stroke = {
            points: t.line.map((p) => pile.pixel(p)),
            width: pile.width,
          };
          if (waitLine("mark", TS, knotOutline(TS, at), { stroke }, 0) === null) near++;
        }
    }
    // Piles with no knot too near for the straight way would test nothing.
    expect(marks).toBeGreaterThan(50);
    expect(near).toBeGreaterThan(0);
  });
});

describe("a pile, drawn", () => {
  type State = ReturnType<typeof start>;
  function frame(
    state: State,
    extra: { prev?: State; part?: number; ui?: PositionUi } = {},
  ) {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(state, TS), {
      prev: extra.prev ?? null,
      state,
      dir: 1,
      ui: extra.ui ?? game.newUi(state),
      animTime: (extra.part ?? 0) * LEAVE_TIME,
      flash: NO_FLASH,
    });
    return opsOfKind(dr.ops, "line");
  }
  /** The lines along stick `i` at rest: its edge, then its body. */
  const along = (lines: ReturnType<typeof frame>, i: number) => {
    const s = sticksOf(start().position, draw.ends)[i];
    const a = layout.pixel(s.a);
    const b = layout.pixel(s.b);
    const r = Math.round;
    return lines.filter(
      (l) => l.x1 === r(a.x) && l.y1 === r(a.y) && l.x2 === r(b.x) && l.y2 === r(b.y),
    );
  };

  it("paints each stick after those below it, its edge under its body", () => {
    const lines = frame(start());
    const first = (i: number) => lines.indexOf(along(lines, i)[0]);
    expect(first(0)).toBeLessThan(first(1));
    expect(first(1)).toBeLessThan(first(2));
    const [edge, body] = along(lines, 1);
    expect(edge.thickness).toBeGreaterThan(body.thickness);
  });

  it("gives two sticks that cross two colors", () => {
    const lines = frame(start());
    expect(along(lines, 0)[1].color).not.toBe(along(lines, 1)[1].color);
  });

  it("leaves out a stick taken, and slides it away while it goes", () => {
    expect(along(frame(played(take(1))), 1)).toEqual([]);
    const going = frame(played(take(1)), { prev: start(), part: 0.5 });
    expect(along(going, 1)).toEqual([]);
    expect(going.length).toBeGreaterThan(frame(played(take(1))).length);
  });

  it("outlines the stick a step names", () => {
    const s = start();
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    const words = unshaped(
      phrase`${mark.as("outline", whole(CELL), [{ x: 0, y: 0 }], "the outlined stick")}.`,
      "callout",
    );
    game.redraw(dr, game.newDrawState(s, TS), {
      prev: null,
      state: s,
      dir: 1,
      ui: game.newUi(s),
      animTime: 0,
      flash: NO_FLASH,
      hint: { move: take(1), rung: "test", explanation: words.text, words },
    });
    const outlined = along(opsOfKind(dr.ops, "line"), 0);
    expect(outlined[0].color).toBe(COL_HINT_OUTLINE);
  });
});
