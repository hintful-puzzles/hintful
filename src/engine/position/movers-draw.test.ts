/**
 * A board of movers on the `stopping` fixture: one picked and sent by pointer
 * and by keyboard, what each frame shows, and its ID.
 */

import { describe, expect, it } from "vitest";
import * as stopping from "../../generated/engine/testing/fixtures/stopping/stopping.compiled.ts";
import { FREE } from "../color/colors.ts";
import { DRAG_ADD, GRID_DARK, HELD } from "../color/palette.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { opened } from "../testing/dealt.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
  rgbLabel,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { AIM } from "./aim-input.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { border } from "./render.ts";

const game = positionParts("stopping", stopping);
const TS = game.preferredTileSize;
const W = 5;
const cell = (x: number, y: number): number => y * W + x;
const middle = (x: number, y: number): Point => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});
/** The marked mover on (0, 2) and another on (3, 2), the goal at (4, 4), a wall
 * right of (1, 0) and one below (2, 1). */
const DESC = `0,2,3,2,4,4,${"01000"}${"00200"}${"0".repeat(15)},3`;
const play = () => {
  const board = opened(game, "5x5p2m3", DESC, TS);
  return {
    ...board,
    at: (x: number, y: number, button: number) => board.press(middle(x, y), button),
    key: (button: number) => board.press({ x: 0, y: 0 }, button),
  };
};
const slide = (b: number, n: number) => ({ move: "slide", b, n }) as const;

describe("a mover picked and sent", () => {
  it("is the marked one at first, and the arrow keys send it", () => {
    const { key, ui } = play();
    expect(AIM.of(ui).mover).toBe(1);
    expect(key(CURSOR_RIGHT)).toEqual(slide(cell(0, 2), cell(1, 2)));
    // The board's edge is on its left.
    expect(key(CURSOR_LEFT)).toBeNull();
  });

  it("is the next one after Enter or Space, and round to the first", () => {
    const { key, ui } = play();
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(AIM.of(ui).mover).toBe(2);
    expect(key(CURSOR_LEFT)).toEqual(slide(cell(3, 2), cell(2, 2)));
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(AIM.of(ui).mover).toBe(1);
  });

  it("is the one a tap is on, and stays picked when it has moved", () => {
    const { at, ui, s } = play();
    at(3, 2, LEFT_BUTTON);
    expect(at(3, 2, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(AIM.of(ui).mover).toBe(2);
    const moved = game.executeMove(s, slide(cell(3, 2), cell(4, 2)));
    const ds = game.newDrawState(moved, TS);
    expect(game.interpretMove(moved, ui, ds, { x: 0, y: 0 }, CURSOR_LEFT)).toEqual(
      slide(cell(4, 2), cell(3, 2)),
    );
  });

  it("goes the way a press beside it lies the furthest along", () => {
    const { at } = play();
    // Four right and one down of the marked one.
    expect(at(4, 3, LEFT_BUTTON)).toEqual(slide(cell(0, 2), cell(1, 2)));
    // One right and two down.
    expect(at(1, 4, LEFT_BUTTON)).toEqual(slide(cell(0, 2), cell(0, 3)));
  });

  it("goes the way it is dragged, whichever was picked", () => {
    const { at, ui } = play();
    at(3, 2, LEFT_BUTTON);
    at(3, 3, LEFT_DRAG);
    expect(at(3, 3, LEFT_RELEASE)).toEqual(slide(cell(3, 2), cell(3, 3)));
    expect(AIM.of(ui).mover).toBe(2);
  });

  it("is not sent by a drag let go of on it", () => {
    const { at } = play();
    at(3, 2, LEFT_BUTTON);
    at(3, 3, LEFT_DRAG);
    at(3, 2, LEFT_DRAG);
    expect(at(3, 2, LEFT_RELEASE)).toBe(UI_UPDATE);
  });
});

describe("a board of movers drawn", () => {
  const start = play().s;
  const colored = rgbLabel;

  function frame({
    s = start,
    ui = {},
    prev = null,
    time = 0,
  }: {
    s?: typeof start;
    ui?: Partial<PositionUi>;
    prev?: typeof start | null;
    time?: number;
  } = {}): readonly DrawOp[] {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(s, TS), {
      prev,
      state: s,
      dir: 1,
      ui: { ...game.newUi(s), ...ui },
      animTime: time,
      flash: NO_FLASH,
    });
    return dr.ops;
  }

  /** The middles of the discs drawn in `color`, each once. */
  const discs = (ops: readonly DrawOp[], color: string): Point[] => {
    const at = opsOfKind(ops, "circle")
      .filter((o) => o.fillRgb === color)
      .map((o) => ({ x: o.cx, y: o.cy }));
    return at.filter((p, i) => at.findIndex((q) => q.x === p.x && q.y === p.y) === i);
  };

  it("rings the one picked", () => {
    const near = (ops: readonly DrawOp[]) =>
      discs(ops, colored(HELD)).map((p) => Math.floor((p.x - border(TS)) / TS));
    expect(near(frame())).toEqual([0]);
    expect(near(frame({ ui: AIM.start({}, { aim: null, mover: 2 }) }))).toEqual([3]);
  });

  it("draws a wall on both squares beside it", () => {
    const line = border(TS) + 2 * TS;
    const walls = opsOfKind(frame(), "rect").filter(
      (o) => o.rgb === colored(GRID_DARK) && o.h === TS && o.y === border(TS),
    );
    expect(walls.map((o) => o.x)).toEqual([line - walls[0].w, line]);
  });

  it("shows a mover on its way between two squares", () => {
    const to = game.executeMove(start, slide(cell(0, 2), cell(1, 2)));
    const total = game.animLength(start, to, 1, { settled: false } as never);
    // It stops against the other on the third square, two along.
    expect(total).toBeCloseTo(0.1 * Math.SQRT2);
    const [half] = discs(
      frame({ s: to, prev: start, time: total / 2 }),
      colored(FREE[0]),
    );
    expect(half.y).toBeCloseTo(middle(1, 2).y, -1);
    expect(Math.abs(half.x - middle(1, 2).x)).toBeLessThan(2);
  });

  it("shows where a dragged one would stop", () => {
    const { at, ui, s } = play();
    at(0, 2, LEFT_BUTTON);
    at(1, 2, LEFT_DRAG);
    const aim = colored(DRAG_ADD);
    const aimed = (ops: readonly DrawOp[]) =>
      ops.filter((o) => Object.values(o).includes(aim)).length;
    expect(aimed(frame({ s, ui }))).toBeGreaterThan(0);
    expect(aimed(frame({ s }))).toBe(0);
  });

  it("is said as text with its walls, its movers and its goal", () => {
    expect(game.textFormat(start)?.split("\n")).toEqual([
      "+--+--+--+--+--+",
      "|.  . |.  .  . |",
      "+  +  +  +  +  +",
      "|.  .  .  .  . |",
      "+  +  +--+  +  +",
      "|1  .  .  2  . |",
      "+  +  +  +  +  +",
      "|.  .  .  .  . |",
      "+  +  +  +  +  +",
      "|.  .  .  .  .+|",
      "+--+--+--+--+--+",
    ]);
  });
});

describe("an ID of movers", () => {
  const params = game.decodeParams("5x5p2m3");
  const rest = `4,4,${"0".repeat(25)}`;

  it("refuses two movers on one square, and one off the board", () => {
    expect(() => game.newState(params, `0,2,0,2,${rest}`)).toThrow();
    expect(() => game.newState(params, `0,2,5,2,${rest}`)).toThrow();
    expect(() => game.newState(params, `0,2,${rest}`)).toThrow();
  });

  it("may end with the fewest moves, which older ones state", () => {
    const s = game.newState(params, `0,2,3,2,${rest}`);
    expect(game.newState(params, `0,2,3,2,${rest},7`)).toEqual(s);
    expect(statusAt(game, s, game.newUi(s))).toBe("Moves: 0");
  });
});
