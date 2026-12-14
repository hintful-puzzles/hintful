/**
 * A board of points put anywhere, on the `webbing` fixture: its ID's lines and
 * laid start, the pass that finds the crossed lines, a drag and the keyboard's
 * cursor, the preferences, and what a frame draws.
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import type { GamePref } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_SHFT,
} from "../input/pointer.ts";
import {
  circleOf,
  crossingPairs,
  extentOf,
  linesOf,
  POINT_MARGIN,
  pointsOf,
} from "../points/points.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { droppedAt, snappedAt } from "./points-input.ts";

const game = positionParts("webbing", webbing);
const TS = 64;
const params = game.decodeParams("6");
const extent = extentOf(6, 3);

/** The hexagon's ring of lines and two chords, which cross on the circle. */
const DESC = "0-1,0-3,0-5,1-2,1-4,2-3,3-4,4-5";
const start = game.newState(params, DESC);
const lines = linesOf((start.board.dealt as unknown as { joined: number[][] }).joined);
const pointsIn = (s: typeof start) => pointsOf(s.position, ["xnum", "ynum", "denom"]);

const ds = () => game.newDrawState(start, TS);
const pixel = (s: typeof start, i: number): Point => {
  const p = pointsIn(s)[i];
  return { x: Math.trunc((p.x * TS) / p.d), y: Math.trunc((p.y * TS) / p.d) };
};

describe("a board's game ID", () => {
  it("lays the points round a circle and writes back its lines in order", () => {
    expect(pointsIn(start)).toEqual(circleOf(6, extent));
    const id = webbing.play.id;
    expect(
      encodePosition(id, 6, {
        position: start.position,
        dealt: start.board.dealt as object,
        par: null,
      }),
    ).toBe(DESC);
  });

  it("reads a line written the other way round, and out of order", () => {
    const turned = game.newState(params, "4-5,1-0,0-3,5-0,2-1,4-1,3-2,4-3");
    expect(turned.board.dealt).toEqual(start.board.dealt);
  });

  it.each([
    ["a point joined to itself", "2-2", "joins a point to itself"],
    ["a line twice, the second turned", "0-1,1-0", "twice"],
    ["a point past the last", "0-6", "out of range"],
  ])("refuses %s", (_, desc, words) => {
    expect(() => game.newState(params, desc)).toThrow(new RegExp(words, "i"));
  });
});

describe("the crossing pass", () => {
  /** Positions scattered on a small grid, where lines often lie on points and
   * on each other. */
  let seed = 1;
  /** A coordinate from 0 to 7, by a linear congruence. */
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 29;
  };
  const scattered = Array.from({ length: 2000 }, () => ({
    xnum: Float64Array.from({ length: 6 }, next),
    ynum: Float64Array.from({ length: 6 }, next),
    denom: new Float64Array(6).fill(2),
  }));

  it("finds a crossing exactly where the compiled finish says there is one", () => {
    let crossed = 0;
    for (const position of scattered) {
      const s = { ...start, position };
      const found = crossingPairs(pointsIn(s), lines).length;
      expect(game.status(s)).toBe(found === 0 ? "solved" : "ongoing");
      if (found > 0) crossed++;
    }
    // Both answers are reached.
    expect(crossed).toBeGreaterThan(0);
    expect(crossed).toBeLessThan(scattered.length);
  });
});

/** A `Ui` as a new game has it. */
const newUi = (): PositionUi => game.newUi(start);

describe("a drag", () => {
  const drag = (ui: PositionUi, i: number, to: Point) => {
    const state = ds();
    expect(
      game.interpretMove(start, ui, state, pixel(start, i), LEFT_BUTTON),
    ).not.toBeNull();
    game.interpretMove(start, ui, state, to, LEFT_DRAG);
    return game.interpretMove(start, ui, state, to, LEFT_RELEASE);
  };

  it("puts the point where it is let go, held inside the frame", () => {
    for (const [to, x, y] of [
      [{ x: 100, y: 90 }, 100, 90],
      [{ x: -50, y: 9999 }, POINT_MARGIN, extent * TS - POINT_MARGIN],
    ] as const) {
      const move = drag(newUi(), 2, to);
      expect(move).toEqual({ move: "place", p: 2, px: x, py: y, pd: TS });
      const next = game.executeMove(start, move as never);
      expect(pixel(next, 2)).toEqual({ x, y });
      expect(next.count).toBe(1);
    }
  });

  it("takes no point from further than a finger's width", () => {
    const from = pixel(start, 0);
    const ui = newUi();
    const past = { x: from.x + 20, y: from.y };
    expect(game.interpretMove(start, ui, ds(), past, LEFT_BUTTON)).toBeNull();
  });

  it("puts a point on the middle of a snap cell, with the preference on", () => {
    const ui = newUi();
    ui.snap = true;
    const move = drag(ui, 2, { x: 100, y: 90 });
    const { px, py, pd } = move as unknown as Record<string, number>;
    expect({ x: px, y: py, d: pd }).toEqual(snappedAt(extent, TS, 6, 100, 90));
    expect(pd).toBe(10);
  });

  it("rounds a fraction of a pixel", () => {
    expect(droppedAt(extent, TS, 10.4, 100.6)).toEqual({ x: 10, y: 101, d: TS });
  });
});

describe("the keyboard", () => {
  const press = (ui: PositionUi, button: number, s = start) =>
    game.interpretMove(s, ui, ds(), { x: 0, y: 0 }, button);

  it("picks out the nearest point the arrow's way, and Tab steps through", () => {
    const ui = newUi();
    press(ui, CURSOR_RIGHT);
    // From the top of the circle, the nearest to the right is its neighbor.
    expect(ui.points?.cursor).toBe(1);
    press(ui, CURSOR_LEFT);
    expect(ui.points?.cursor).toBe(0);
    press(ui, CURSOR_SELECT2);
    expect(ui.points?.cursor).toBe(1);
    press(ui, CURSOR_SELECT2 | MOD_SHFT);
    press(ui, CURSOR_SELECT2 | MOD_SHFT);
    expect(ui.points?.cursor).toBe(5);
  });

  it("picks a point up, carries it half a unit and puts it down", () => {
    const ui = newUi();
    press(ui, CURSOR_SELECT);
    press(ui, CURSOR_SELECT);
    expect(ui.points?.held).toBe(0);
    press(ui, CURSOR_RIGHT);
    const move = press(ui, CURSOR_SELECT);
    const from = pixel(start, 0);
    expect(move).toEqual({
      move: "place",
      p: 0,
      px: from.x + TS / 2,
      py: from.y,
      pd: TS,
    });
    expect(ui.points).toMatchObject({ held: -1, cursor: 0 });
  });

  it("leaves a point put down where it was picked up exactly as it was", () => {
    const ui = newUi();
    press(ui, CURSOR_SELECT);
    press(ui, CURSOR_SELECT);
    const move = press(ui, CURSOR_SELECT);
    expect(game.executeMove(start, move as never).position).toEqual(start.position);
  });
});

describe("the preferences", () => {
  it("are the three the description declares, by their keys", () => {
    const prefs = (game as { prefs?: GamePref<PositionUi>[] }).prefs ?? [];
    expect(prefs.map((p) => p.kw)).toEqual([
      "snap-to-grid",
      "show-crossed-edges",
      "vertex-style",
    ]);
    const ui = newUi();
    expect(ui.crossed).toBe(true);
    for (const p of prefs)
      if (p.type === "boolean") p.set(ui, !p.get(ui));
      else p.set(ui, 1);
    expect([ui.snap, ui.crossed, ui.numbers]).toEqual([true, false, true]);
  });
});

describe("a frame", () => {
  const frame = (change: (ui: PositionUi) => void) => {
    const ui = newUi();
    change(ui);
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds(), {
      state: start,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    return dr.ops;
  };
  const lineColors = (ops: ReturnType<typeof frame>) =>
    // The frame's four sides are drawn first.
    new Set(
      opsOfKind(ops, "line")
        .slice(4)
        .map((o) => o.color),
    );

  it("draws each line and point, the crossed lines in another color", () => {
    const ops = frame(() => {});
    expect(opsOfKind(ops, "circle")).toHaveLength(6);
    // The frame's four sides and the lines.
    expect(opsOfKind(ops, "line")).toHaveLength(4 + lines.length);
    expect(lineColors(ops).size).toBe(2);
    expect(
      lineColors(
        frame((ui) => {
          ui.crossed = false;
        }),
      ).size,
    ).toBe(1);
  });

  it("writes each point's number with that preference", () => {
    const ops = frame((ui) => {
      ui.numbers = true;
    });
    expect(opsOfKind(ops, "text").map((o) => o.text)).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
    ]);
  });

  it("sets the held point and its neighbors apart", () => {
    const color = (ops: ReturnType<typeof frame>) =>
      new Set(opsOfKind(ops, "circle").map((o) => o.fill)).size;
    expect(color(frame(() => {}))).toBe(1);
    expect(
      color(
        frame((ui) => {
          ui.points = {
            held: 0,
            cursor: -1,
            at: { x: 30, y: 30, d: TS },
            dropped: false,
          };
        }),
      ),
    ).toBe(3);
  });
});
