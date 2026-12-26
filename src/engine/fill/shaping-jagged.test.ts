/**
 * A board of borders whose outline the deal cuts (`space.grid.outline`,
 * `dealt`), on the `shaping` fixture's ruleset Jagged: its ID, the walls round
 * its squares, how it is drawn and printed, and what a player can put off it.
 */

import { describe, expect, it } from "vitest";
import * as shaping from "../../generated/engine/testing/fixtures/shaping/shaping.compiled.ts";
import { pentominoOf } from "../board/pentominoes.ts";
import { COL_BACKGROUND } from "../color/roles.ts";
import { paramsError } from "../game-id/params.ts";
import { CURSOR_DOWN, CURSOR_LEFT, CURSOR_RIGHT, CURSOR_UP } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { wallGroups } from "../solve/described-rules.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { spaceOf } from "./board.ts";
import { fillGame } from "./game.ts";
import { offSquares } from "./off-squares.ts";
import { shapeKey } from "./shaping/input.ts";
import { letterEdit, placedAt, wallLaying } from "./shaping/lay.ts";
import { solveBoard } from "./solving.ts";

const game = fillGame("shaping", shaping);
const params = (id: string) => {
  const p = game.decodeParams(id);
  expect(game.validateParams(p, true)).toBeNull();
  return p;
};
const p = params("6x10jo");
const dealt = ["a", "b", "c", "d", "e"].map((seed) => game.newDesc(p, randomNew(seed)));
const boards = dealt.map(({ desc }) => game.newState(p, desc));

/** The squares off board `b`. */
const offOf = (b: (typeof boards)[number]): number[] =>
  [...(offSquares(shaping, b) ?? [])].flatMap((o, c) => (o === 1 ? [c] : []));

// Two squares off the board at the top left, one below the other, and an F
// given beside the lower.
const corner = game.newState(params("5x5jo"), "AdAs,fF");

describe("a jagged board's deal", () => {
  it("is finished by the ladder, each shape once and none off the board", () => {
    for (const b of boards) {
      const off = offOf(b);
      expect(off.length % 5).toBe(0);
      expect(off.length).toBeGreaterThan(0);
      const got = solveBoard(shaping, b, shaping.TIER.easy);
      expect(got.verdict).toBe("solved");
      const { cells } = wallGroups(got.values, spaceOf(shaping, b), 1);
      const regions = [...cells.values()].filter((G) => !off.includes(G[0]));
      expect(regions.map((G) => G.length)).toEqual(regions.map(() => 5));
      expect(new Set(regions.map((G) => pentominoOf(b.w, G))).size).toBe(
        regions.length,
      );
      expect(regions.length * 5 + off.length).toBe(b.w * b.h);
    }
  });

  it("is written before the letters, and only on a jagged board", () => {
    expect(offOf(corner)).toEqual([0, 5]);
    expect([...(corner.dealt as shaping.Dealt).letter.at]).toEqual([6]);
    for (const { desc } of dealt) expect(desc).toMatch(/^[A-Za-z]+,[A-Za-z]*$/);
    const whole = params("5x5");
    expect(game.newDesc(whole, randomNew("a")).desc).not.toContain(",");
    expect(offSquares(shaping, game.newState(whole, "F"))).toBeNull();
  });

  it("may be cut from more squares than the twelve cover, and no other each once", () => {
    const refusal = (id: string) => game.validateParams(game.decodeParams(id), true);
    expect(refusal("8x10jo")).toBeNull();
    expect(refusal("8x10o")).toMatch(/at most 60 squares/);
    expect(refusal("10x11jo")).toMatch(/100/);
    // Jagged has each shape once with nothing said, and refuses it put off.
    const said = game.decodeParams("8x10j");
    expect(said).toEqual(game.decodeParams("8x10jo"));
    expect(paramsError(game, { ...said, variations: [] }, true)).toMatch(
      /Each shape once must be on for Jagged/,
    );
  });
});

describe("the squares off a jagged board", () => {
  it("have a wall on every side from the start, which no move takes down", () => {
    const sp = spaceOf(shaping, corner);
    for (const c of [0, 5])
      for (const e of sp.cellEdges[c]) {
        expect(corner.values[e]).toBe(1);
        expect(() => game.executeMove(corner, { set: [e, 0] })).toThrow(/fixed/);
      }
  });

  it("are drawn as the ground round the board, and no other square is", () => {
    const { recording } = renderScenario({ game, id: `6x10jo:${dealt[0].desc}` });
    const ts = game.preferredTileSize ?? 32;
    const ground = recording.ops.flatMap((o) =>
      o.op === "rect" && o.w === ts && o.h === ts && o.color === COL_BACKGROUND
        ? [o]
        : [],
    );
    const [x0, y0] = [Math.min(...ground.map((o) => o.x)), 0].map((v) => v % ts);
    const squares = ground.map(
      (o) => Math.floor((o.y - y0) / ts) * p.w + Math.floor((o.x - x0) / ts),
    );
    expect(squares.sort((a, b) => a - b)).toEqual(offOf(boards[0]));
  });

  it("print as nothing, and the outline as the grid's rim", () => {
    const lines = (game.textFormat?.(corner) ?? "").split("\n");
    expect(lines[0]).toBe("    +---+---+---+---+");
    expect(lines[1]).toMatch(/^ {4}\|/);
    expect(lines[2].startsWith("    +")).toBe(true);
    expect(lines[3]).toMatch(/^ {4}\| F/);
    expect(lines[4].startsWith("+---+")).toBe(true);
  });

  it("take no letter", () => {
    const edit = letterEdit(shaping, corner, 2, [0, 1, 5], false);
    expect(edit).toEqual({ letter: [1, 2] });
  });

  it("take no shape, which goes to the nearest place it fits", () => {
    const I = 1;
    const upright = 0;
    // Over the squares off the board, a square to the right of them.
    expect(placedAt(shaping, corner, I, upright, { x: 0.6, y: 2.5 })).toEqual([
      1, 6, 11, 16, 21,
    ]);
    const plain = game.newState(params("5x5"), "F");
    expect(placedAt(shaping, plain, I, upright, { x: 0.6, y: 2.5 })).toEqual([
      0, 5, 10, 15, 20,
    ]);
    // Where nothing near the pointer has room, it is over none.
    const deep = game.newState(params("5x5jo"), "CbCbCbCbCb,");
    expect(placedAt(shaping, deep, I, upright, { x: 0.5, y: 2.5 })).toBeNull();
  });

  it("are passed over by the cursor, which starts on the board", () => {
    // Off it are the first square, and all but the first and last of the third
    // row.
    const b = game.newState(params("5x5jo"), "AiCl,");
    expect(offOf(b)).toEqual([0, 10, 11, 12]);
    const ui = game.newUi(b);
    const ds = game.newDrawState(b, 32);
    const walk = (button: number, n: number): [number, number] => {
      for (let i = 0; i < n; i++) game.interpretMove(b, ui, ds, { x: 0, y: 0 }, button);
      return [ui.cursor.x, ui.cursor.y];
    };
    expect([ui.cursor.x, ui.cursor.y]).toEqual([3, 1]);
    // Left as far as the edge of the square off the board, and no further.
    expect(walk(CURSOR_LEFT, 3)).toEqual([2, 1]);
    // Down past the row off the board, whose edges it stops on.
    expect(walk(CURSOR_RIGHT, 1)).toEqual([3, 1]);
    expect(walk(CURSOR_DOWN, 3)).toEqual([3, 4]);
    expect(walk(CURSOR_DOWN, 1)).toEqual([3, 6]);
    // With a shape in hand it is on a square, and one on the board.
    game.interpretMove(b, ui, ds, { x: 0, y: 0 }, shapeKey(wallLaying(shaping), 1));
    expect([ui.cursor.x, ui.cursor.y]).toEqual([3, 7]);
    expect(walk(CURSOR_UP, 1)).toEqual([3, 3]);
  });
});
