/**
 * A planning game's joined tiles, drawn: on the `scoring` fixture, each tile
 * a free color with a gap between it and the next, bridged where two
 * neighbors are of one value, the empty value the bare field, a selected tile
 * white with its color at its middle, a lost board's tiles dark at theirs.
 */

import { describe, expect, it } from "vitest";
import * as scoring from "../../generated/engine/testing/fixtures/scoring/scoring.compiled.ts";
import { FREE, FREE_NAMES, WHITE } from "../color/colors.ts";
import { COL_ERROR, FIRST_GAME_SLOT } from "../color/roles.ts";
import { type Flash, NO_FLASH, ownFlash } from "../render/win-wave.ts";
import {
  type DrawOp,
  opsOfKind,
  RecordingDrawing,
} from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { colorWordOf } from "./colors-draw.ts";
import { positionParts } from "./game.ts";
import type { PositionUi } from "./input.ts";
import { SELECT } from "./input.ts";
import { gapOf, joinedSize } from "./joined-draw.ts";
import { border } from "./render.ts";

const game = positionParts("scoring", scoring);
const TS = 32;
const GAP = gapOf(TS);
const B = border(TS);
const INNER = TS - GAP;
const palette = game.colors(DEFAULT_BACKGROUND);
/** The field's slot, the third of the game's own. */
const FIELD = FIRST_GAME_SLOT + 2;

/** `1 2 1` over `1 3 2`. */
const state = (desc = "1,2,1,1,3,2", params = "3x2c3s1") =>
  game.newState(game.decodeParams(params), desc);
const start = state();

interface Shown {
  readonly ui?: PositionUi;
  readonly flash?: Flash;
}

function frame(
  ds: ReturnType<typeof game.newDrawState>,
  s: ReturnType<typeof state> = start,
  { ui = game.newUi(s), flash = NO_FLASH }: Shown = {},
): DrawOp[] {
  const dr = new RecordingDrawing(palette);
  game.redraw(dr, ds, { prev: null, state: s, dir: 1, ui, animTime: 0, flash });
  return dr.ops;
}

const fresh = (s = start) => game.newDrawState(s, TS);
const rects = (ops: readonly DrawOp[]) => opsOfKind(ops, "rect");
/** The rects a tile at `(x, y)` paints: its body first. */
const at = (ops: readonly DrawOp[], x: number, y: number) =>
  rects(ops).filter(
    (o) =>
      o.x >= B + x * TS &&
      o.x < B + (x + 1) * TS &&
      o.y >= B + y * TS &&
      o.y < B + (y + 1) * TS,
  );

describe("a board of joined tiles", () => {
  it("is a gap less than its tiles and their border in size", () => {
    expect(game.computeSize({ w: 3, h: 2, diff: 0 }, TS)).toEqual({
      w: 3 * TS + 2 * B - GAP,
      h: 2 * TS + 2 * B - GAP,
    });
    expect(joinedSize({ w: 1, h: 1 }, TS).w).toBe(TS + 2 * B - GAP);
  });

  it("frames the field, then paints each tile in the free color after the empty value", () => {
    const ops = frame(fresh());
    expect(rects(ops)[0]).toMatchObject({ x: B - GAP - 1, y: B - GAP - 1 });
    const first = palette.indexOf(FREE[0]);
    const body = (x: number, y: number) =>
      at(ops, x, y).find((o) => o.color >= first)?.color;
    expect(body(0, 0)).toBe(first);
    expect(body(1, 0)).toBe(first + 1);
    expect(body(1, 1)).toBe(first + 2);
    expect(palette[first + 1]).toBe(FREE[1]);
  });

  it("bridges the gap between two tiles of one value, and not between two of another", () => {
    const ops = frame(fresh());
    // (0, 0) and (0, 1) are both 1: the first is a tile and a gap tall.
    expect(at(ops, 0, 0).some((o) => o.w === INNER && o.h === TS)).toBe(true);
    // (1, 0) is 2, and (2, 0) is 1: neither joins right.
    const piece = palette.indexOf(FREE[1]);
    expect(at(ops, 1, 0).some((o) => o.color === piece && o.w !== INNER)).toBe(false);
  });

  it("bridges the gap to the right between two tiles of one value", () => {
    // `1 1 2` over `3 2 2`: (0, 0) joins right, and (1, 1) does.
    const side = state("1,1,2,3,2,2", "3x2c3s1");
    const ops = frame(fresh(side), side);
    const piece = palette.indexOf(FREE[0]);
    expect(at(ops, 0, 0).some((o) => o.color === piece && o.w === TS)).toBe(true);
    expect(at(ops, 2, 0).some((o) => o.color === piece + 1 && o.w === TS)).toBe(false);
  });

  it("paints a taken tile as the field", () => {
    const next = game.executeMove(start, { move: "take", s: 0 });
    const ops = frame(fresh(next), next);
    const [field] = at(ops, 0, 0);
    expect(field.color).toBe(FIELD);
    expect(at(ops, 0, 0).every((o) => o.color === field.color)).toBe(true);
  });

  it("repaints only the tiles a move changes", () => {
    const ds = fresh();
    frame(ds);
    expect(frame(ds)).toEqual([]);
  });

  it("paints a selected tile white with its color at its middle", () => {
    const ui = game.newUi(start);
    SELECT.of(ui).selected = { at: 0, cells: [0, 2, 3] };
    const ops = frame(fresh(), start, { ui });
    const tile = at(ops, 0, 0);
    expect(tile.some((o) => palette[o.color] === WHITE && o.w === INNER)).toBe(true);
    const middle = tile.find((o) => o.w === Math.floor(INNER / 2));
    expect(palette[middle?.color ?? -1]).toBe(FREE[0]);
    // A tile that is not selected has no middle of its own.
    expect(at(ops, 1, 0).some((o) => o.w === Math.floor(INNER / 2))).toBe(false);
  });

  it("lets the lost board's tiles show an ink middle, and hides the cursor", () => {
    const stuck = state("1,2,3", "3x1c3s1");
    const ui = game.newUi(stuck);
    ui.cursor = { ...ui.cursor, visible: true, x: 0, y: 0 };
    expect(game.status(stuck)).toBe("lost");
    const ops = frame(fresh(stuck), stuck, { ui });
    expect(at(ops, 0, 0).some((o) => o.w === Math.floor(INNER / 2))).toBe(true);
    expect(opsOfKind(ops, "line").length + opsOfKind(ops, "polygon").length).toBe(0);
  });

  it("draws the cursor on a tile, and not on a lost board", () => {
    const ui = game.newUi(start);
    ui.cursor = { ...ui.cursor, visible: true, x: 1, y: 1 };
    const shown = frame(fresh(), start, { ui });
    const bare = frame(fresh(), start);
    expect(shown.length).toBeGreaterThan(bare.length);
  });

  it("blinks the field in the loss's color where the board is lost", () => {
    const stuck = state("1,2,3", "3x1c3s1");
    const ops = frame(fresh(stuck), stuck, { flash: ownFlash(0.01) });
    expect(rects(ops).some((o) => o.color === COL_ERROR)).toBe(true);
  });

  it("says a value by the color after the empty one", () => {
    const word = colorWordOf({
      colors: { layer: "tile", bounds: "joined", empty: 0 },
    });
    expect(word(1)).toBe(FREE_NAMES[0]);
    expect(word(3)).toBe(FREE_NAMES[2]);
  });
});
