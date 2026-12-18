/**
 * Moving a block, by each control, on the `whirling` fixture: the gesture its
 * description states, as the compiler writes it.
 */

import { describe, expect, it } from "vitest";
import * as whirling from "../../generated/engine/testing/fixtures/whirling/whirling.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  MOD_NUM_KEYPAD,
  MOD_SHFT,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { controlsMarkdown } from "../input/target-verb.ts";
import { positionParts } from "./game.ts";

const game = positionParts("whirling", whirling);
const TS = game.preferredTileSize;
const BORDER = TS / 2;

/** A board the player has touched nothing of, and what a player does. */
function play(params = "4x4n2") {
  const p = game.decodeParams(params);
  const numbers = Array.from({ length: p.w * p.h }, (_, c) => c + 1);
  const s = game.newState(p, numbers.join());
  const ui = game.newUi(s);
  const ds = game.newDrawState(s, TS);
  const press = (x: number, y: number, button: number) =>
    game.interpretMove(s, ui, ds, { x, y }, button);
  return {
    s,
    ui,
    /** A press this many tiles from the grid's corner. */
    at: (x: number, y: number, button: number) =>
      press(BORDER + x * TS, BORDER + y * TS, button),
    key: (button: number) => press(0, 0, button),
    char: (c: string, mods = 0) => press(0, 0, c.charCodeAt(0) | mods),
    hover: (p: { x: number; y: number } | null) =>
      game.hover?.(s, ui, ds, p && { x: BORDER + p.x * TS, y: BORDER + p.y * TS }),
  };
}

const left = (b: number) => ({ move: "left", b });
const right = (b: number) => ({ move: "right", b });

describe("a press on a block", () => {
  it("moves it by the left button, and back by the right", () => {
    const { at } = play();
    expect(at(2, 2, LEFT_BUTTON)).toEqual(left(5));
    expect(at(2, 2, RIGHT_BUTTON)).toEqual(right(5));
    // A finger held still is the right button.
    expect(game).not.toHaveProperty("input.ignoresSecondaryButton");
  });

  it.each([
    ["4x4n2", 4, 4, 2],
    ["5x4n3", 5, 4, 3],
    ["6x5n4", 6, 5, 4],
    ["3x3n3", 3, 3, 3],
  ])(
    "takes the one whose center is nearest, of those that hold its square: %s",
    (id, w, h, n) => {
      const { at } = play(id);
      let pressed = 0;
      for (let y = 1 / 16; y < h; y += 1 / 8)
        for (let x = 1 / 16; x < w; x += 1 / 8) {
          const from = (bx: number, by: number) =>
            Math.hypot(x - bx - n / 2, y - by - n / 2);
          const holding: { b: number; away: number }[] = [];
          for (let by = 0; by <= h - n; by++)
            for (let bx = 0; bx <= w - n; bx++) {
              const holds =
                Math.floor(x) >= bx &&
                Math.floor(x) < bx + n &&
                Math.floor(y) >= by &&
                Math.floor(y) < by + n;
              if (holds) holding.push({ b: by * w + bx, away: from(bx, by) });
            }
          const nearest = holding.reduce((a, b) => (b.away < a.away ? b : a));
          expect(at(x, y, LEFT_BUTTON)).toEqual(left(nearest.b));
          pressed++;
        }
      expect(pressed).toBe(64 * w * h);
    },
  );

  it("does nothing off the squares", () => {
    const { at } = play();
    for (const [x, y] of [
      [-0.1, 2],
      [2, -0.1],
      [4, 2],
      [2, 4],
    ])
      expect(at(x, y, LEFT_BUTTON)).toBeNull();
  });

  it("makes no move the rules refuse", () => {
    const guarded = positionParts("whirling", {
      ...whirling,
      rules: (...on: Parameters<typeof whirling.rules>) => ({
        ...whirling.rules(...on),
        legal: (_: whirling.Position, m: whirling.Move) => m.move === "right",
      }),
    });
    const { s, ui } = play();
    const ds = guarded.newDrawState(s, TS);
    const press = (button: number) =>
      guarded.interpretMove(s, ui, ds, { x: 2 * TS, y: 2 * TS }, button);
    expect([press(LEFT_BUTTON), press("a".charCodeAt(0))]).toEqual([null, null]);
    expect(press(RIGHT_BUTTON)).toEqual(right(5));
  });
});

describe("a mouse over a board of blocks", () => {
  it("is over the block a press would take, until it leaves", () => {
    const { ui, hover } = play();
    expect(ui.hovered).toBeNull();
    expect(hover({ x: 2, y: 2 })).toBe(UI_UPDATE);
    expect(ui.hovered).toEqual({ x: 1, y: 1 });
    // Within one block's reach nothing is painted again.
    expect(hover({ x: 2.2, y: 1.8 })).toBeNull();
    expect(hover({ x: 3.5, y: 2 })).toBe(UI_UPDATE);
    expect(ui.hovered).toEqual({ x: 2, y: 1 });
    expect(hover({ x: 4.2, y: 2 })).toBe(UI_UPDATE);
    expect(ui.hovered).toBeNull();
    hover({ x: 2, y: 2 });
    expect([hover(null), hover(null)]).toEqual([UI_UPDATE, null]);
    expect(ui.hovered).toBeNull();
  });
});

describe("the keys of a board of blocks", () => {
  it("step a cursor over the blocks, whose block the select keys move", () => {
    const { ui, key } = play("5x4n3");
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT)).toEqual(left(0));
    for (let i = 0; i < 5; i++) key(CURSOR_RIGHT);
    for (let i = 0; i < 5; i++) key(CURSOR_DOWN);
    expect(ui.cursor).toMatchObject({ x: 2, y: 1 });
    expect(key(CURSOR_SELECT)).toEqual(left(7));
    expect(key(CURSOR_SELECT2)).toEqual(right(7));
  });

  it("have a letter for each corner's block, whose capital moves it back", () => {
    const { ui, char } = play("5x4n3");
    expect([..."abcd"].map((c) => char(c))).toEqual([0, 2, 5, 7].map(left));
    expect([..."ABCD"].map((c) => char(c, MOD_SHFT))).toEqual([0, 2, 5, 7].map(right));
    expect([char("e"), char("@")]).toEqual([null, null]);
    expect(ui.cursor?.visible).toBe(false);
  });

  it("have the keypad's digits, for a block exactly where each stands", () => {
    const pad = (id: string) => {
      const { char } = play(id);
      return [..."0123456789"].map((c) => {
        const m = char(c, MOD_NUM_KEYPAD);
        return m === null ? null : (m as ReturnType<typeof left>).b;
      });
    };
    // Three blocks each way; then three across and two down; then two and two.
    expect(pad("4x4n2")).toEqual([null, 8, 9, 10, 4, 5, 6, 0, 1, 2]);
    expect(pad("5x4n3")).toEqual([null, 5, 6, 7, null, null, null, 0, 1, 2]);
    expect(pad("4x4n3")).toEqual([null, 4, null, 5, null, null, null, 0, null, 1]);
    expect(play().char("7", MOD_NUM_KEYPAD)).toEqual(left(0));
    expect(play().char("7")).toBeNull();
  });
});

it("the controls name a block, and what each button does to it", () => {
  if (game.targetVerbs === undefined) throw new Error("no target verbs");
  expect(controlsMarkdown(game.targetVerbs)).toContain(
    "Click a block to whirl it to the left. Right-click it to whirl it to the right.",
  );
});
