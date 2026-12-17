/**
 * A planning game of tiles, on the `shunting` fixture: numbered trucks that
 * shunt along their row into the empty bay, or one at a time down a column.
 * Its arrows act beside the bay, a move counts the trucks it shifts, and each
 * truck is drawn, animated and marked by its number.
 */

import { describe, expect, it } from "vitest";
import * as shunting from "../../generated/engine/testing/fixtures/shunting/shunting.compiled.ts";
import { COL_HINT_OUTLINE } from "../color/roles.ts";
import { DESC_REPEATED } from "../contract/desc-error.ts";
import { mark, type Sentence, unshaped } from "../contract/hint-words.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
} from "../input/pointer.ts";
import { type Flash, NO_FLASH, sweepStep, WIN_NONE } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { decodePosition, encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import { SLIDE_TIME } from "./line-draw.ts";
import { border } from "./render.ts";
import { pieceKind } from "./tiles.ts";

const game = positionParts("shunting", shunting);
const TS = 48;
const at = (desc: string) => game.newState(game.decodeParams("3x2"), desc);
const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** The bay is last in the top row, and shunting both its trucks finishes. */
const start = at("1,2,0,3,4,5");
const shunt = (e: number, t: number): shunting.Move => ({ move: "shunt", e, t });

describe("a list in a planning game's ID", () => {
  const { id } = shunting.play;

  it("is read and written back", () => {
    expect([...start.position.truck]).toEqual([1, 2, 0, 3, 4, 5]);
    const { position } = start;
    expect(encodePosition(id, 3, { position, ...start.board })).toBe("1,2,0,3,4,5");
  });

  it.each([
    "1,2,0,3,4,4",
    "1,2,0,3,4",
    "1,2,0,3,4,6",
    "1,2,0,3,4,5,",
  ])("refuses %s", (desc) => {
    expect(decodePosition(id, { w: 3, h: 2 }, desc).ok).toBe(false);
  });

  it("says a value given twice is repeated", () => {
    expect(decodePosition(id, { w: 3, h: 2 }, "1,2,0,3,4,4")).toMatchObject({
      error: DESC_REPEATED,
    });
  });
});

describe("a weighed move", () => {
  it("adds its weight to the count, and each move of a line its own", () => {
    expect(game.executeMove(start, shunt(2, 0)).count).toBe(2);
    expect(game.executeMove(start, shunt(2, 1)).count).toBe(1);
    const line = [shunt(2, 0), shunt(0, 3), shunt(3, 5)];
    expect(game.executeMove(start, { line }).count).toBe(2 + 1 + 2);
  });
});

describe("arrows beside a cell the position gives", () => {
  /** The bay is in the middle of the top row. */
  const s = at("1,0,2,3,4,5");
  const ui = game.newUi(s);
  const ds = game.newDrawState(s, TS);
  const press = (button: number, p = { x: -1, y: -1 }) =>
    game.interpretMove(s, ui, ds, p, button);

  it("move the piece there the way they point", () => {
    expect(press(CURSOR_RIGHT)).toEqual(shunt(1, 0));
    expect(press(CURSOR_LEFT)).toEqual(shunt(1, 2));
    expect(press(CURSOR_UP)).toEqual(shunt(1, 4));
  });

  it("do nothing off the board, and leave no cursor for the select keys", () => {
    expect(press(CURSOR_DOWN)).toBeNull();
    expect(press(CURSOR_SELECT)).toBeNull();
    expect(ui).toEqual({});
  });

  it("make the move a press on the same cell makes", () => {
    expect(press(LEFT_BUTTON, middle(0, 0))).toEqual(press(CURSOR_RIGHT));
    expect(press(LEFT_BUTTON, middle(0, 1))).toBeNull();
  });

  it("act at that cell", () => {
    expect(game.input.keysActAt?.(s, ui, ds)).toEqual(middle(1, 0));
  });
});

describe("a board of tiles", () => {
  type State = typeof start;
  type Draw = ReturnType<typeof game.newDrawState>;
  const kind = pieceKind(shunting.play.draw);

  const frame = (
    ds: Draw,
    state: State,
    over: {
      prev?: State;
      animTime?: number;
      flash?: Flash;
      words?: Sentence | null;
    } = {},
  ): DrawOp[] => {
    const { prev = null, animTime = 0, flash = NO_FLASH, words = null } = over;
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev,
      state,
      dir: 1,
      ui: game.newUi(state),
      animTime,
      flash,
      ...(words === null
        ? {}
        : {
            hint: { move: shunt(2, 1), rung: "test", explanation: words.text, words },
          }),
    });
    return dr.ops;
  };
  const fresh = () => game.newDrawState(start, TS);
  /** Where each number is drawn, in order. */
  const numbers = (ops: readonly DrawOp[]) =>
    opsOfKind(ops, "text").map(({ text, x, y }) => ({ text, x, y }));

  it("draws each tile's number at its cell, none in the hole, and once", () => {
    const ds = fresh();
    expect(numbers(frame(ds, start))).toEqual([
      { text: "1", ...middle(0, 0) },
      { text: "2", ...middle(1, 0) },
      { text: "3", ...middle(0, 1) },
      { text: "4", ...middle(1, 1) },
      { text: "5", ...middle(2, 1) },
    ]);
    expect(frame(ds, start)).toEqual([]);
  });

  it("follows every tile of a move from its old cell to its new one", () => {
    const ds = fresh();
    frame(ds, start);
    const end = game.executeMove(start, shunt(2, 0));
    const during = frame(ds, end, { prev: start, animTime: SLIDE_TIME / 2 });
    expect(numbers(during)).toEqual([
      { text: "1", x: middle(0, 0).x + TS / 2, y: middle(0, 0).y },
      { text: "2", x: middle(1, 0).x + TS / 2, y: middle(1, 0).y },
    ]);
    // Settled, each is painted once more, where it ended.
    expect(numbers(frame(ds, end))).toEqual([
      { text: "1", ...middle(1, 0) },
      { text: "2", ...middle(2, 0) },
    ]);
    expect(frame(ds, end)).toEqual([]);
  });

  it("leaves nothing of a tile on one at rest that it passes over", () => {
    // Solve and its undo take a tile further than a move does: here 1 crosses
    // 2, which stays, on its way to the first cell.
    const before = at("0,2,1,3,4,5");
    const end = at("1,2,0,3,4,5");
    const ds = fresh();
    frame(ds, before);
    const during = frame(ds, end, { prev: before, animTime: SLIDE_TIME / 2 });
    // The one at rest is painted under the one that crosses it.
    expect(numbers(during)).toEqual([
      { text: "2", ...middle(1, 0) },
      { text: "1", ...middle(1, 0) },
    ]);
    const after = numbers(frame(ds, end));
    expect(after).toContainEqual({ text: "1", ...middle(0, 0) });
    expect(after).toContainEqual({ text: "2", ...middle(1, 0) });
    expect(frame(ds, end)).toEqual([]);
  });

  it("puts a ring on the tile its words name, which carries it as it moves", () => {
    const words = unshaped(mark.as("ring", kind, [2], "Truck 2"), "callout");
    /** How far the one ring's middle is from `x`; the recorder rounds a ring
     * to whole pixels, so one pixel is nothing. */
    const ringOff = (ops: readonly DrawOp[], x: number) => {
      const rings = opsOfKind(ops, "ring");
      expect(rings).toHaveLength(1);
      return Math.abs(rings[0].x + rings[0].w / 2 - x);
    };
    const ds = fresh();
    expect(ringOff(frame(ds, start, { words }), middle(1, 0).x)).toBeLessThanOrEqual(1);
    const end = game.executeMove(start, shunt(2, 1));
    const during = frame(ds, end, { prev: start, animTime: SLIDE_TIME / 2, words });
    expect(ringOff(during, middle(1, 0).x + TS / 2)).toBeLessThanOrEqual(1);
    // Taken away, the tile is painted without it.
    frame(ds, end, { words });
    const after = frame(ds, end);
    expect(opsOfKind(after, "ring")).toEqual([]);
    expect(numbers(after)).toEqual([{ text: "2", ...middle(2, 0) }]);
  });

  it("marks a callout's cells as what stands there, the hole included", () => {
    const end = game.executeMove(start, shunt(2, 0));
    const [words] = game.callouts(end);
    expect(words?.text).toBe("The empty bay is first and the highest truck is last.");
    const sides = opsOfKind(frame(fresh(), end, { words }), "rect").filter(
      (r) => r.color === COL_HINT_OUTLINE,
    );
    const cells = new Set(
      sides.map(
        (r) =>
          `${Math.floor((r.x - border(TS)) / TS)},${Math.floor((r.y - border(TS)) / TS)}`,
      ),
    );
    expect([...cells].sort()).toEqual(["0,0", "2,1"]);
  });

  it("asks the win flash about every tile once, and never the hole", () => {
    const asked: number[] = [];
    const flash: Flash = {
      ...NO_FLASH,
      winning: true,
      win: (position) => {
        asked.push(position);
        return WIN_NONE;
      },
    };
    frame(fresh(), start, { flash });
    const tiles = [0, 1, 3, 4, 5].map((c) => sweepStep(c % 3, Math.floor(c / 3)));
    expect(asked).toEqual(tiles);
  });

  it("is numbers in columns in the text format, the hole blank", () => {
    expect(game.textFormat(start)).toBe("1 2  \n3 4 5");
  });
});
