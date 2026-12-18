/** The aim across a side of a tiling's tile (the `tumbling` fixture): a key
 * and a press each roll the solid across the side that lies their way, and
 * a hint's click beyond a side makes that roll. */

import { describe, expect, it } from "vitest";
import * as tumbling from "../../generated/engine/testing/fixtures/tumbling/tumbling.compiled.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  LEFT_BUTTON,
  MOD_NUM_KEYPAD,
} from "../input/pointer.ts";
import { positionParts } from "./game.ts";
import { boardTiling } from "./rolls.ts";
import { sideClick } from "./side-aim-input.ts";
import { Direction, pixelOf, tilingLayout } from "./tiling.ts";

const tumble = positionParts("tumbling", tumbling);
const TS = 40;
const pad = (digit: string) => MOD_NUM_KEYPAD | digit.charCodeAt(0);

/** Board `params` with the solid on tile `at` and nothing painted, and the
 * way each press or key there rolls it, or `null` for none. */
function board(params: string, at: number) {
  const p = tumble.decodeParams(params);
  const tiled = boardTiling(tumbling.play, p);
  if (tiled === null) throw new Error("a tiled board");
  const hex = "0".repeat(Math.ceil(tiled.tiles.length / 4));
  const s = tumble.newState(p, `${hex},${at}`);
  const ui = tumble.newUi(s);
  const ds = tumble.newDrawState(s, TS);
  const center = pixelOf(tilingLayout(tiled, TS), TS, tiled.tiles[at]);
  const way = (point: { x: number; y: number }, button: number): number | null => {
    const made = tumble.interpretMove(s, ui, ds, point, button);
    if (made === null) return null;
    expect(made).toMatchObject({ move: "roll", s: at });
    return (made as { r: number }).r;
  };
  return { tiled, s, ui, ds, center, way };
}

describe("an aim across a tile's side", () => {
  const { Left, Right, Up, Down } = Direction;

  it("rolls a cube the way an arrow or a pad's digit points, and no way diagonally", () => {
    // Tile 5 of a 4x4 grid has a square on every side.
    const { center, way } = board("c4x4", 5);
    const keys = [CURSOR_LEFT, CURSOR_RIGHT, CURSOR_UP, CURSOR_DOWN];
    expect(keys.map((k) => way(center, k))).toEqual([Left, Right, Up, Down]);
    expect([..."4682"].map((d) => way(center, pad(d)))).toEqual([
      Left,
      Right,
      Up,
      Down,
    ]);
    expect([..."7913"].map((d) => way(center, pad(d)))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("rolls off no edge of the tiling", () => {
    const { center, way } = board("c4x4", 0);
    expect([CURSOR_LEFT, CURSOR_UP].map((k) => way(center, k))).toEqual([null, null]);
    expect(way({ x: center.x - TS, y: center.y }, LEFT_BUTTON)).toBeNull();
  });

  it("rolls a triangle across the side a diagonal leans toward", () => {
    // Tile 3 of t1x2 points down, its flat side up, with a neighbor on each
    // side.
    const { tiled, center, way } = board("t1x2", 3);
    expect(tiled.tiles[3].flip).toBe(true);
    expect([..."7913"].map((d) => way(center, pad(d)))).toEqual([Up, Up, Left, Right]);
    expect([way(center, CURSOR_UP), way(center, CURSOR_DOWN)]).toEqual([Up, null]);
  });

  it("rolls toward a press anywhere, by the side whose sector it is in", () => {
    const { center, way } = board("c4x4", 5);
    // Far off the solid's square, and on it beside the middle.
    expect(way({ x: center.x + 3 * TS, y: center.y + TS }, LEFT_BUTTON)).toBe(Right);
    expect(way({ x: center.x - 2, y: center.y + 5 }, LEFT_BUTTON)).toBe(Down);
    expect(way(center, LEFT_BUTTON)).toBeNull();
  });

  it.each(["c4x4", "t1x2", "o2x2", "i3x3"])(
    "on %s makes each roll by a hint's click beyond its side, from every tile",
    (params) => {
      const { tiled } = board(params, 0);
      let rolls = 0;
      for (let at = 0; at < tiled.tiles.length; at++) {
        const { s, way } = board(params, at);
        // The tile each roll lands on, -1 off the tiling.
        const { dest } = s.board.dealt as { dest: readonly (readonly number[])[] };
        dest[at].forEach((to, r) => {
          if (to < 0) return;
          expect(way(sideClick(tiled, TS, at, r), LEFT_BUTTON)).toBe(r);
          rolls++;
        });
      }
      expect(rolls).toBeGreaterThan(tiled.tiles.length * 2);
    },
  );

  it("acts on keys at the middle of the solid's tile", () => {
    const { s, ui, ds, center } = board("i3x3", 7);
    expect(tumble.input.keysActAt?.(s, ui, ds)).toEqual(center);
  });
});
