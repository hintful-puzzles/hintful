/**
 * A board of linked chains (`play.follow`) on the `stringing` fixture: its
 * numbers and letters, the links the board makes itself, the trail a deal
 * samples and the number and arrow a square its ID writes.
 */

import { describe, expect, it } from "vitest";
import * as stringing from "../../generated/engine/testing/fixtures/stringing/stringing.compiled.ts";
import { DESC_REPEATED, validateDesc } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { paramSpaceOf, solveBoard } from "./board.ts";
import { fillGame } from "./game.ts";

const game = fillGame("stringing", stringing);
const params = { ...game.decodeParams("3x3cde") };
// 3x3 whose top row runs east to the corner, the others given as needed.
//   1>  .>  .v
//   .   .   .
//   .   .   9
// Arrows: a north, b north-east, c east, d south-east, e south, f south-west,
// g west, h north-west.
const DESC = "1ccececeg9a";

const sp = paramSpaceOf(stringing, params);
const at = (x: number, y: number) => y * 3 + x;
/** The board after `links`, each `[from, to]`. */
function linked(desc: string, links: readonly (readonly [number, number])[]) {
  let board = game.newState(params, desc);
  for (const [from, to] of links) {
    const value =
      1 +
      Math.max(
        Math.abs((to % 3) - (from % 3)),
        Math.abs(Math.floor(to / 3) - Math.floor(from / 3)),
      );
    board = game.executeMove(board, { set: [from, value] });
  }
  return board;
}

describe("a board of chains", () => {
  it("holds only the last square's value from the start", () => {
    const board = game.newState(params, DESC);
    expect([...board.fixed].flatMap((f, c) => (f ? [c] : []))).toEqual([at(2, 2)]);
    expect(sp.cells.length).toBe(9);
  });

  it("numbers a chain from a given and letters one with none", () => {
    const board = linked(DESC, [
      [at(0, 0), at(1, 0)],
      [at(0, 1), at(1, 1)],
    ]);
    const num = [...(board.chain ?? [])];
    expect(num.slice(0, 2)).toEqual([1, 2]);
    // Set 1, its head and the square after.
    expect([num[at(0, 1)], num[at(1, 1)]]).toEqual([10, 11]);
  });

  it("round-trips the desc of a dealt board, which the ladder finishes", () => {
    for (let seed = 0; seed < 5; seed++) {
      const { desc } = game.newDesc(params, randomNew(`stringing-${seed}`));
      const board = game.newState(params, desc);
      expect(solveBoard(stringing, board, 0).verdict, desc).toBe("solved");
    }
  });

  it("refuses a number given twice", () => {
    expect(validateDesc(game, params, DESC.replace("9a", "1a"))).toBe(DESC_REPEATED);
  });

  it("links a number to the next where its arrow reaches it", () => {
    // 1 and 2 both given, the 1 pointing at the 2: the board links them.
    const board = game.newState(params, "1c2cececeg9a");
    expect(board.values[at(0, 0)]).toBe(2);
  });
});

describe("a board of chains played", () => {
  const TS = 48;
  const ds = game.newDrawState(game.newState(params, DESC), TS);
  const mid = (c: number) => ({
    x: (c % 3) * TS + 1 + TS / 2,
    y: Math.floor(c / 3) * TS + 1 + TS / 2,
  });
  /** The move a drag from square `a` to square `z` makes with `button`. */
  function dragged(
    board: ReturnType<typeof game.newState>,
    a: number,
    z: number | null,
    right = false,
  ) {
    const ui = game.newUi(board);
    const [down, move, up] = right
      ? [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE]
      : [LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE];
    const to = z === null ? { x: -10, y: -10 } : mid(z);
    game.interpretMove(board, ui, ds, mid(a), down);
    game.interpretMove(board, ui, ds, to, move);
    return game.interpretMove(board, ui, ds, to, up);
  }

  it("links the same pair from either end", () => {
    const board = game.newState(params, DESC);
    const link = { set: [at(0, 0), 2] };
    expect(dragged(board, at(0, 0), at(1, 0))).toEqual(link);
    expect(dragged(board, at(1, 0), at(0, 0), true)).toEqual(link);
  });

  it("makes no link into a square its arrow misses, or onto itself", () => {
    const board = game.newState(params, DESC);
    expect(dragged(board, at(0, 0), at(0, 1))).toBe(UI_UPDATE);
    expect(dragged(board, at(0, 0), at(0, 0))).toBe(UI_UPDATE);
  });

  it("takes a lettered chain up whole by a right drag off the board", () => {
    const board = linked(DESC, [
      [at(0, 1), at(1, 1)],
      [at(1, 1), at(2, 1)],
    ]);
    expect(dragged(board, at(0, 1), null, true)).toEqual({
      set: [at(0, 1), 0, at(1, 1), 0],
    });
    // A left drag off takes the pressed square's own links alone.
    expect(dragged(board, at(0, 1), null)).toEqual({ set: [at(0, 1), 0] });
  });

  it("draws an arrow or star a square and the chain's numbers", () => {
    const { desc } = game.newDesc(params, randomNew("stringing-drawn"));
    const shown = renderScenario({ game, id: `3x3cde:${desc}` });
    const polygons = shown.recording.ops.filter((o) => o.op === "polygon");
    expect(polygons.length).toBe(9);
    expect(shown.recording.ops.some((o) => o.op === "text")).toBe(true);
  });

  it("writes the board as text", () => {
    expect(game.textFormat?.(game.newState(params, DESC))).toContain("9");
  });
});

describe("a board of chains hinted", () => {
  it("links the whole board, every step followed by its move", () => {
    const said = new Set<string>();
    for (let seed = 0; seed < 4; seed++) {
      const p = game.decodeParams("4x4cde");
      let board = game.newState(p, game.newDesc(p, randomNew(`hinted-${seed}`)).desc);
      while (game.status(board) !== "solved") {
        const got = game.hint.plan(board);
        if (!got.ok) throw new Error(got.error);
        const [step] = got.steps;
        said.add(step.explanation);
        expect(game.hint.keepTrack(step.move, step, board)).toBe("completed");
        board = game.executeMove(board, step.move);
      }
    }
    // Both techniques speak, each of an arrow and a square.
    const all = [...said].join(" ");
    expect(all).toMatch(/this arrow points only at the ringed square/i);
    expect(all).toMatch(/outlined arrows? into the ringed square/);
  });
});
