/**
 * A board of points put anywhere, on the `webbing` fixture: its ID's lines and
 * laid start, the pass that finds the crossed lines, a drag and the keyboard's
 * cursor, the preferences, and what a frame draws.
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import {
  COL_ERROR,
  COL_FLASH,
  COL_FLASH_LEAD,
  COL_HINT_OUTLINE,
} from "../color/roles.ts";
import type { GamePref } from "../contract/game.ts";
import { stepMarks } from "../contract/hint-words.ts";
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
import { Midend } from "../midend/midend.ts";
import {
  CROSSING,
  circleOf,
  crossingPairs,
  extentOf,
  linesOf,
  POINT,
  POINT_MARGIN,
  pointsOf,
} from "../points/points.ts";
import { randomNew } from "../random/index.ts";
import { type Flash, NO_FLASH } from "../render/win-wave.ts";
import { expectRing, ringsOf } from "../testing/mark-shape.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { expectWinFlashTravels, winFlashRun } from "../testing/win-flash.ts";
import { encodePosition } from "./desc.ts";
import { positionGame, positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { droppedAt, POINTS, snappedAt } from "./points-input.ts";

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
    POINTS.of(ui).snap = true;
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
    expect(POINTS.of(ui)?.cursor).toBe(1);
    press(ui, CURSOR_LEFT);
    expect(POINTS.of(ui)?.cursor).toBe(0);
    press(ui, CURSOR_SELECT2);
    expect(POINTS.of(ui)?.cursor).toBe(1);
    press(ui, CURSOR_SELECT2 | MOD_SHFT);
    press(ui, CURSOR_SELECT2 | MOD_SHFT);
    expect(POINTS.of(ui)?.cursor).toBe(5);
  });

  it("picks a point up, carries it half a unit and puts it down", () => {
    const ui = newUi();
    press(ui, CURSOR_SELECT);
    press(ui, CURSOR_SELECT);
    expect(POINTS.of(ui)?.held).toBe(0);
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
    expect(POINTS.of(ui)).toMatchObject({ held: -1, cursor: 0 });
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
    expect(POINTS.of(ui).crossed).toBe(true);
    for (const p of prefs)
      if (p.type === "boolean") p.set(ui, !p.get(ui));
      else p.set(ui, 1);
    expect([POINTS.of(ui).snap, POINTS.of(ui).crossed, POINTS.of(ui).numbers]).toEqual([
      true,
      false,
      true,
    ]);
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
          POINTS.of(ui).crossed = false;
        }),
      ).size,
    ).toBe(1);
  });

  it("writes each point's number with that preference", () => {
    const ops = frame((ui) => {
      POINTS.of(ui).numbers = true;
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
          POINTS.of(ui).held = 0;
          POINTS.of(ui).at = { x: 30, y: 30, d: TS };
        }),
      ),
    ).toBe(3);
  });
});

const played = positionGame("webbing", webbing);

describe("a hint's frame", () => {
  const id =
    "10:0-4,0-5,0-7,0-8,1-2,1-3,1-8,1-9,2-4,2-6,2-9,3-5,3-6,3-9,4-7,4-8,5-7,6-9";

  it("rings the point and its spot, the move inside, and each cleared crossing", () => {
    const { recording, hint } = renderScenario({ game: played, id, showHint: true });
    expectRing(recording.ops, { rings: 2 });
    const ink = ringsOf(recording.ops)[0].color;
    expect(
      opsOfKind(recording.ops, "line").filter((o) => o.color === ink),
    ).toHaveLength(2);
    const cleared = stepMarks(hint).of("outline", CROSSING);
    expect(cleared.length).toBeGreaterThan(0);
    // Two strokes to a crossing's ring.
    expect(
      opsOfKind(recording.ops, "circle").filter(
        (o) => o.fill === -1 && o.outline === COL_HINT_OUTLINE,
      ),
    ).toHaveLength(2 * cleared.length);
  });

  it("keeps the spot's ring and its end of the line with the point's hidden", () => {
    // The app finds a reference's marks by drawing the board without them: a
    // spot whose end of the line went with the point read as the point's.
    const { midend, palette, hint } = renderScenario({
      game: played,
      id,
      showHint: true,
    });
    const refs = hint?.words?.refs ?? [];
    const moved = (hint?.move as unknown as { p: number } | undefined)?.p;
    const point = refs.findIndex(
      (r) => r.kind === POINT && r.elements.length === 1 && r.elements[0] === moved,
    );
    expect(point).toBeGreaterThanOrEqual(0);
    midend.hideHintReference(point);
    const hidden = new RecordingDrawing(palette);
    midend.redraw(hidden);
    expectRing(hidden.ops, { rings: 1 });
    const ink = ringsOf(hidden.ops)[0].color;
    expect(opsOfKind(hidden.ops, "line").filter((o) => o.color === ink)).toHaveLength(
      1,
    );
  });
});

describe("a preference changed", () => {
  it("repaints the board without the crossed lines' color", () => {
    const midend = new Midend(played);
    expect(midend.newGameFromId(`6:${DESC}`)).toBeNull();
    const red = () => {
      const dr = new RecordingDrawing(midend.getColorPalette());
      midend.redraw(dr);
      return opsOfKind(dr.ops, "line").filter((o) => o.color === COL_ERROR).length;
    };
    expect(red()).toBeGreaterThan(0);
    midend.setPreferences({ "show-crossed-edges": false });
    expect(red()).toBe(0);
  });
});

describe("the win flash", () => {
  const n = 10;
  const { desc } = played.newDesc(played.decodeParams(`${n}`), randomNew("flash"));
  const dealt = played.newState(played.decodeParams(`${n}`), desc);
  const answer = played.solve?.(dealt, dealt);
  if (!answer?.ok) throw new Error("the board does not solve");
  const state = played.executeMove(dealt, answer.move);

  const paint = (flash: Flash) => {
    const dr = new RecordingDrawing(played.colors(DEFAULT_BACKGROUND));
    played.redraw(dr, played.newDrawState(state, TS), {
      prev: null,
      state,
      dir: 1,
      ui: played.newUi(state),
      animTime: 0,
      flash,
    });
    return dr.ops;
  };
  const isFlash = (color: number) => color === COL_FLASH || color === COL_FLASH_LEAD;
  const flashLines = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "line").filter((o) => isFlash(o.color));
  /** The points a frame draws in a flash color, ring and all, as `x,y`. */
  const points = (ops: readonly DrawOp[]): string[] =>
    opsOfKind(ops, "circle")
      .filter((o) => o.outline === o.fill && isFlash(o.fill))
      .map((o) => `${o.cx},${o.cy}`);
  const step = (key: string): number => {
    const [x, y] = key.split(",").map(Number);
    return x - y;
  };

  it("travels every point, from the bottom left to the top right", () => {
    expectWinFlashTravels(winFlashRun(paint, points), n, step);
  });

  it("draws a lit line three pixels wide, lit with the end it reaches first", () => {
    const { frames } = winFlashRun(paint, (frame) => frame);
    for (const ops of frames) {
      const on = new Set(points(ops));
      for (const op of flashLines(ops)) {
        const a = `${op.x1},${op.y1}`;
        const b = `${op.x2},${op.y2}`;
        expect(on.has(step(a) <= step(b) ? a : b)).toBe(true);
      }
    }
    const lines = frames.flatMap(flashLines);
    expect(new Set(lines.map((op) => op.thickness))).toEqual(new Set([3]));
    expect(new Set(lines.map((op) => op.color))).toEqual(
      new Set([COL_FLASH, COL_FLASH_LEAD]),
    );
  });
});
