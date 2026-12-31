/**
 * A board of tiles whose blocks turn, on the `whirling` fixture: what a move
 * records, each tile turned with its block either way and back by Undo, the
 * time a turn takes, the outlines, the pivots, the hint's ring and arrow, the
 * stripes, the way a tile faces and the text format.
 */

import { describe, expect, it } from "vitest";
import * as whirling from "../../generated/engine/testing/fixtures/whirling/whirling.compiled.ts";
import { COL_CURSOR, COL_HINT_OUTLINE, FIRST_GAME_SLOT } from "../color/roles.ts";
import { mark, type Sentence, unshaped } from "../contract/hint-words.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { blockKind, turnTime } from "./block-draw.ts";
import { HOVER } from "./block-input.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { SLIDE_TIME } from "./line-draw.ts";
import { border } from "./render.ts";

const game = positionParts("whirling", whirling);
const TS = 48;
const B = border(TS);
const kind = blockKind(whirling.play.draw);
/** The ink of the triangle that shows which way a tile faces. */
const COL_FACING = FIRST_GAME_SLOT + 7;

type State = ReturnType<typeof game.newState>;
type Draw = ReturnType<typeof game.newDrawState>;

/** The board `params`, its tiles in order. */
const board = (params: string, desc?: string): State => {
  const p = game.decodeParams(params);
  const values = Array.from({ length: p.w * p.h }, (_, c) => c + 1);
  return game.newState(p, desc ?? values.join());
};
const left = (b: number): whirling.Move => ({ move: "left", b });
const right = (b: number): whirling.Move => ({ move: "right", b });
const middle = (x: number, y: number) => ({
  x: B + x * TS + TS / 2,
  y: B + y * TS + TS / 2,
});

const frame = (
  ds: Draw,
  state: State,
  over: {
    prev?: State;
    dir?: number;
    animTime?: number;
    ui?: Partial<PositionUi>;
    words?: Sentence;
    move?: object;
  } = {},
): DrawOp[] => {
  const { prev = null, dir = 1, animTime = 0, words, move = left(0) } = over;
  const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
  game.redraw(dr, ds, {
    prev,
    state,
    dir,
    ui: { ...game.newUi(state), ...over.ui },
    animTime,
    flash: NO_FLASH,
    ...(words === undefined
      ? {}
      : {
          hint: { move: move as never, rung: "test", explanation: words.text, words },
        }),
  });
  return dr.ops;
};
/** Where each number is drawn, in order. */
const numbers = (ops: readonly DrawOp[]) =>
  opsOfKind(ops, "text").map(({ text, x, y }) => ({ text, x, y }));
const numberAt = (ops: readonly DrawOp[], text: string) =>
  numbers(ops).find((n) => n.text === text);

describe("a move of a block", () => {
  const s = board("3x3n2");

  it("records the block and whether it was moved back", () => {
    expect(game.executeMove(s, left(4)).block).toEqual({ at: 4, back: false });
    expect(game.executeMove(s, right(1)).block).toEqual({ at: 1, back: true });
    const line = game.executeMove(s, { line: [left(0), right(4)] });
    expect(line.block).toEqual({ at: 4, back: true });
  });

  it("takes longer to show the larger the block", () => {
    const ui = game.newUi(s);
    expect(game.animLength(s, game.executeMove(s, left(0)), 1, ui)).toBe(SLIDE_TIME);
    const big = board("4x4n3");
    const turnedBig = game.executeMove(big, left(0));
    expect(game.animLength(big, turnedBig, 1, ui)).toBe(SLIDE_TIME * Math.sqrt(2));
  });
});

describe("a block that turns", () => {
  const start = board("3x3n2");
  const fresh = () => game.newDrawState(start, TS);
  const time = turnTime(2);

  it.each([
    // The tile that comes to the first cell, and where it came from.
    ["left", left(0), "2", middle(1, 0)],
    ["right", right(0), "4", middle(0, 1)],
  ])("takes each of its tiles round with it, %s", (_name, move, comes, from) => {
    const ds = fresh();
    frame(ds, start);
    const end = game.executeMove(start, move);
    expect(numberAt(frame(ds, end, { prev: start }), comes)).toEqual({
      text: comes,
      ...from,
    });
    // Halfway, it is an eighth of the way round from the block's middle.
    const half = numberAt(frame(ds, end, { prev: start, animTime: time / 2 }), comes);
    const pivot = { x: B + TS, y: B + TS };
    const to = middle(0, 0);
    // Between where it was and where it goes, as far from the middle as both.
    const between = {
      x: (from.x + to.x) / 2 - pivot.x,
      y: (from.y + to.y) / 2 - pivot.y,
    };
    const scale = TS / Math.SQRT2 / Math.hypot(between.x, between.y);
    expect(half).toEqual({
      text: comes,
      x: Math.round(pivot.x + between.x * scale),
      y: Math.round(pivot.y + between.y * scale),
    });
    const landed = numberAt(frame(ds, end, { prev: start, animTime: time }), comes);
    expect(landed).toEqual({ text: comes, ...middle(0, 0) });
    // The midend's last tick may run past the move's length.
    const past = numberAt(frame(ds, end, { prev: start, animTime: 2 * time }), comes);
    expect(past).toEqual({ text: comes, ...middle(0, 0) });
  });

  it("turns back as Undo shows it", () => {
    const ds = fresh();
    const end = game.executeMove(start, left(0));
    frame(ds, end);
    // Undo shows the earlier state, from the later one.
    const ops = frame(ds, start, { prev: end, dir: -1 });
    expect(numberAt(ops, "2")).toEqual({ text: "2", ...middle(0, 0) });
    const landed = frame(ds, start, { prev: end, dir: -1, animTime: time });
    expect(numberAt(landed, "2")).toEqual({ text: "2", ...middle(1, 0) });
  });

  it("paints its tiles every frame of the turn, and the rest once", () => {
    const ds = fresh();
    frame(ds, start);
    const end = game.executeMove(start, left(4));
    const during = numbers(frame(ds, end, { prev: start, animTime: time / 3 }));
    expect(during.map((n) => n.text).sort()).toEqual(["5", "6", "8", "9"]);
    expect(numbers(frame(ds, end, { prev: start, animTime: time / 2 }))).toHaveLength(
      4,
    );
    // Settled, each is painted once more, where it ended, and then not again.
    expect(
      numbers(frame(ds, end))
        .map((n) => n.text)
        .sort(),
    ).toEqual(["5", "6", "8", "9"]);
    expect(numbers(frame(ds, end))).toEqual([]);
  });

  it("is no turn where a line of moves changed more than its last", () => {
    const ds = fresh();
    frame(ds, start);
    const end = game.executeMove(start, { line: [left(0), left(4)] });
    const ops = frame(ds, end, { prev: start });
    // Every tile that changed is painted where it ends, and none turns.
    expect(numberAt(ops, "2")).toEqual({ text: "2", ...middle(0, 0) });
    // A tile clips to itself, and a turn to its block.
    expect(opsOfKind(ops, "clip").filter((c) => c.w > TS)).toEqual([]);
  });
});

describe("a board of blocks at rest", () => {
  const start = board("3x3n2");
  const fresh = () => game.newDrawState(start, TS);
  /** The cells with a side of the cursor's color. */
  const outlined = (ops: readonly DrawOp[]) =>
    new Set(
      opsOfKind(ops, "rect")
        .filter((r) => r.color === COL_CURSOR)
        .map((r) => `${Math.floor((r.x - B) / TS)},${Math.floor((r.y - B) / TS)}`),
    );

  it("has a dot at the pivot of every block, every frame", () => {
    const ds = fresh();
    for (const ops of [frame(ds, start), frame(ds, start)]) {
      const dots = opsOfKind(ops, "circle").map(({ cx, cy }) => `${cx},${cy}`);
      const corners = [1, 2].flatMap((y) =>
        [1, 2].map((x) => `${B + x * TS},${B + y * TS}`),
      );
      expect(dots.sort()).toEqual(corners.sort());
    }
  });

  it("has an odd block's dot below its middle number", () => {
    const big = board("4x4n3");
    const ops = frame(game.newDrawState(big, TS), big);
    const [dot] = opsOfKind(ops, "circle");
    expect(dot.cx).toBe(middle(1, 1).x);
    expect(dot.cy).toBeGreaterThan(middle(1, 1).y);
  });

  it("outlines the cursor's block, and the one under the mouse", () => {
    const cursor = { x: 1, y: 1, visible: true };
    const ds = fresh();
    frame(ds, start);
    expect(outlined(frame(ds, start, { ui: { cursor } }))).toEqual(
      new Set(["1,1", "2,1", "1,2", "2,2"]),
    );
    const hovered = { x: 0, y: 0 };
    const both = frame(ds, start, { ui: HOVER.start({ cursor }, { hovered }) });
    // Only the tiles whose outline changed are painted again.
    expect(outlined(both)).toEqual(new Set(["0,0", "1,0", "0,1", "1,1"]));
    const moved = frame(ds, start, { ui: HOVER.start({}, { hovered }) });
    expect(outlined(moved)).toEqual(new Set(["1,1"]));
    expect(
      numbers(moved)
        .map((n) => n.text)
        .sort(),
    ).toEqual(["5", "6", "8", "9"]);
  });

  it("rings the pivot of the hint's block, its arrow the way it turns", () => {
    const words = unshaped(mark.as("ring", kind, [4], "this block"), "callout");
    const pivot = { x: B + 2 * TS, y: B + 2 * TS };
    /** The ring, and what is drawn inside it. */
    const ringed = (move: object) => {
      const ops = frame(fresh(), start, { words, move });
      const at = ops.findIndex((op) => op.op === "ring");
      const ring = opsOfKind(ops, "ring");
      expect(ring).toHaveLength(1);
      const { x, y, w, h } = ring[0];
      expect(Math.abs(x + w / 2 - pivot.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(y + h / 2 - pivot.y)).toBeLessThanOrEqual(1);
      const end = ops.findIndex((op, i) => i > at && op.op === "unclip");
      return opsOfKind(ops.slice(at, end), "polygon").map((p) => p.points);
    };
    const anticlockwise = ringed(left(4));
    const clockwise = ringed(right(4));
    expect(anticlockwise).toHaveLength(2);
    // Each is the other mirrored across the pivot's column.
    const mirrored = clockwise.map((points) =>
      points.map(([x, y]) => [Math.round(2 * pivot.x - x), Math.round(y)]),
    );
    const rounded = anticlockwise.map((points) =>
      points.map(([x, y]) => [Math.round(x), Math.round(y)]),
    );
    for (const [i, points] of rounded.entries())
      for (const [j, [x, y]] of points.entries()) {
        expect(Math.abs(x - mirrored[i][j][0])).toBeLessThanOrEqual(1);
        expect(Math.abs(y - mirrored[i][j][1])).toBeLessThanOrEqual(1);
      }
  });

  it("stripes the cells the hint names, which stay as tiles turn", () => {
    const words = unshaped(mark.as("stripes", kind, [5], "this tile"), "callout");
    const ds = fresh();
    const hatch = opsOfKind(frame(ds, start, { words }), "hatch");
    expect(hatch).toHaveLength(1);
    expect(Math.floor((hatch[0].x - B) / TS)).toBe(2);
    expect(Math.floor((hatch[0].y - B) / TS)).toBe(1);
    const end = game.executeMove(start, left(4));
    const during = frame(ds, end, { prev: start, animTime: turnTime(2) / 2, words });
    expect(opsOfKind(during, "hatch").map(({ x, y }) => ({ x, y }))).toEqual([
      { x: hatch[0].x, y: hatch[0].y },
    ]);
  });
});

describe("a callout on a board of blocks", () => {
  /** The cells with a side of the hint's outline. */
  const outlined = (ops: readonly DrawOp[]) =>
    [
      ...new Set(
        opsOfKind(ops, "rect")
          .filter((r) => r.color === COL_HINT_OUTLINE)
          .map((r) => `${Math.floor((r.x - B) / TS)},${Math.floor((r.y - B) / TS)}`),
      ),
    ].sort();

  it("outlines the cells it names, each a sort of its own", () => {
    const s = board("3x3n2");
    const [order, upright] = game.callouts(s);
    expect(upright).toBeNull();
    if (order === null) throw new Error("no callout");
    expect(order.text).toMatch(/^The numbers run in order/);
    expect(outlined(frame(game.newDrawState(s, TS), s, { words: order }))).toEqual([
      "0,0",
      "2,2",
    ]);
  });

  it("outlines a plate where the board turns them", () => {
    const s = board("3x3n2o", "1u2l3u4u5u6u7u8u9u");
    const [, upright] = game.callouts(s);
    if (upright === null || upright === undefined) throw new Error("no callout");
    expect(outlined(frame(game.newDrawState(s, TS), s, { words: upright }))).toEqual([
      "0,0",
    ]);
  });
});

describe("tiles that turn as they move", () => {
  // Every tile upright, but the second, which is turned a quarter to the left.
  const start = board("3x3n2o", "1u2l3u4u5u6u7u8u9u");

  /** The point of each tile's triangle, as far from its middle as it goes. */
  const points = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "polygon")
      .filter((p) => p.fill === COL_FACING)
      .map((p) => p.points[2]);

  it("shows which way each faces", () => {
    const tips = points(frame(game.newDrawState(start, TS), start));
    expect(tips).toHaveLength(9);
    expect(tips[0][0]).toBeCloseTo(middle(0, 0).x, 5);
    expect(tips[0][1]).toBeLessThan(middle(0, 0).y);
    expect(tips[1][0]).toBeLessThan(middle(1, 0).x);
    expect(tips[1][1]).toBeCloseTo(middle(1, 0).y, 5);
  });

  it("turns it with its block", () => {
    const end = game.executeMove(start, left(0));
    const ds = game.newDrawState(start, TS);
    frame(ds, start);
    // At the turn's start, the tile come to the first cell is as it was.
    const [tip] = points(frame(ds, end, { prev: start }));
    expect(tip[0]).toBeLessThan(middle(1, 0).x);
    expect(Math.abs(tip[1] - middle(1, 0).y)).toBeLessThanOrEqual(1);
  });

  it("writes it after each number in the text format", () => {
    expect(game.textFormat(start)).toBe("1^ 2< 3^\n4^ 5^ 6^\n7^ 8^ 9^");
    expect(game.textFormat(board("3x3n2"))).toBe("1 2 3\n4 5 6\n7 8 9");
  });
});
