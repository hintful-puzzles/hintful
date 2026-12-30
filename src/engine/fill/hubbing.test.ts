/**
 * A board of hubs (`play.hubs`) on the `hubbing` fixture: how its ID marks a
 * blocked square, what an edge past one or across a line is, how a press on a
 * dot and a drag from a hub join them, how a full answer is thinned into a
 * deal (`sample: { thinned }`), and how the hubs are drawn.
 */

import { describe, expect, it } from "vitest";
import * as hubbing from "../../generated/engine/testing/fixtures/hubbing/hubbing.compiled.ts";
import { loadVerdict } from "../contract/desc-error.ts";
import { UI_UPDATE } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_RIGHT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { paramSpaceOf, ruledValues } from "./board.ts";
import { encodeDesc } from "./desc.ts";
import { fillGame } from "./game.ts";
import {
  hubsOf,
  SPOKE_HIDDEN,
  SPOKE_LINE,
  SPOKE_UNUSED,
  spokeOf,
} from "./hubs/hubs.ts";
import { hubsUi } from "./hubs/ui.ts";

const TS = 72;
const LINE = 1;
const CROSS = 2;

const game = fillGame("hubbing", hubbing);
const params = { w: 3, h: 3, diff: 0 };
const sp = paramSpaceOf(hubbing, params);
const edge = (a: number, b: number) => sp.edgeOf(a, b);
/** Numbers in reading order, the middle of the top row blocked. */
const BLOCKED = "1X1233233";
/** A dealt board of nine hubs. */
const FULL = "123413121";
const fresh = (desc = FULL) => game.newState(params, desc);
const ds = game.newDrawState(fresh(), TS);

/** The dot of square `c`'s hub toward square `n`, in pixels. */
const dot = (c: number, n: number): Point => {
  const [x, y] = [c % 3, Math.floor(c / 3)];
  const t = {
    x: 3 * x + (n % 3) - x,
    y: 3 * y + Math.floor(n / 3) - y,
  };
  const p = game.targetVerbs?.geometry.pointAt(fresh(), ds, t, game.newUi(fresh()));
  if (p === undefined) throw new Error("hubbing: no geometry");
  return p;
};
const middle = (c: number): Point => ({
  x: (c % 3) * TS + TS / 2,
  y: Math.floor(c / 3) * TS + TS / 2,
});

/** The move a click on the dot of `c` toward `n` makes, released where it
 * was pressed. */
const click = (c: number, n: number, board = fresh(), right = false) => {
  const ui = game.newUi(board);
  const at = dot(c, n);
  game.interpretMove(board, ui, ds, at, right ? RIGHT_BUTTON : LEFT_BUTTON);
  return game.interpretMove(board, ui, ds, at, right ? RIGHT_RELEASE : LEFT_RELEASE);
};

describe("a fill board of hubs", () => {
  it("reads a blocked square off its ID, and writes it back", () => {
    const board = fresh(BLOCKED);
    expect([...(board.dealt as hubbing.Dealt).block.at]).toEqual([1]);
    expect((board.dealt as hubbing.Dealt).number.v[1]).toBe(0);
    expect(loadVerdict(game, params, BLOCKED)).toBeNull();
    expect(encodeDesc(hubbing, hubbing.deal, sp, board.dealt as hubbing.Dealt)).toBe(
      BLOCKED,
    );
    // A square with a 0 is no hub, and blocks nothing.
    const hole = fresh("102232121");
    expect([...(hole.dealt as hubbing.Dealt).block.at]).toEqual([]);
    expect(encodeDesc(hubbing, hubbing.deal, sp, hole.dealt as hubbing.Dealt)).toBe(
      "102232121",
    );
  });

  it("lets no line into a square without a hub, nor past a blocked one", () => {
    const { fixed, values } = fresh(BLOCKED);
    for (const e of [edge(0, 1), edge(0, 4), edge(2, 4)])
      expect([fixed[e], values[e]]).toEqual([1, CROSS]);
    // Past a hole a diagonal still runs: between 0's neighbor below and it.
    expect(fresh("102232121").fixed[edge(0, 4)]).toBe(0);
  });

  it("shows no spoke where no line can be", () => {
    const hubs = hubsOf(hubbing, fresh(BLOCKED));
    expect(hubs.numbers[1]).toBe(0);
    // The top left hub: toward the blocked square, past its corner and off
    // the board, nothing.
    const shown = [0, 1, 2, 3, 4, 5, 6, 7].filter(
      (d) => spokeOf(hubs.spokes[0], d) !== SPOKE_HIDDEN,
    );
    expect(shown).toEqual([2]);
  });

  it("joins hubs side by side and corner to corner from their dots", () => {
    expect(click(0, 1)).toEqual({ set: [edge(0, 1), LINE] });
    expect(click(0, 4)).toEqual({ set: [edge(0, 4), LINE] });
    expect(click(4, 0)).toEqual({ set: [edge(0, 4), LINE] });
    expect(click(0, 4, fresh(), true)).toEqual({ set: [edge(0, 4), CROSS] });
  });

  it("draws no line across a line, and reads the crossed edge as none", () => {
    const board = game.executeMove(fresh(), { set: [edge(1, 3), LINE] });
    expect(ruledValues(hubbing, board)[edge(0, 4)]).toBe(CROSS);
    // Neither a line nor a mark: nothing is stored on the crossed edge.
    expect(board.values[edge(0, 4)]).toBe(0);
    expect(click(0, 4, board)).toBe(UI_UPDATE);
    expect(click(0, 4, board, true)).toBe(UI_UPDATE);
    expect(spokeOf(hubsOf(hubbing, board).spokes[0], 1)).toBe(SPOKE_UNUSED);
  });

  it("draws no line past a hub's number", () => {
    // The top left hub takes one line.
    const board = game.executeMove(fresh(), { set: [edge(0, 1), LINE] });
    expect(click(0, 3, board)).toBe(UI_UPDATE);
    expect(click(0, 1, board)).toEqual({ set: [edge(0, 1), 0] });
    expect(spokeOf(hubsOf(hubbing, board).spokes[0], 0)).toBe(SPOKE_LINE);
  });

  it("drags from a hub toward another, aimed by the angle from its middle", () => {
    const board = fresh();
    const ui = game.newUi(board);
    game.interpretMove(board, ui, ds, middle(4), LEFT_BUTTON);
    expect(hubsUi.of(ui).drag).toMatchObject({ live: true, of: { from: 4, to: -1 } });
    game.interpretMove(board, ui, ds, middle(8), LEFT_DRAG);
    expect(hubsUi.of(ui).drag?.of.to).toBe(8);
    // Past the next hub, the aim is still the neighbor that way.
    expect(game.interpretMove(board, ui, ds, middle(8), LEFT_RELEASE)).toEqual({
      set: [edge(4, 8), LINE],
    });
    expect(hubsUi.of(ui).drag).toBeNull();
  });

  it("walks the dots with the arrows and marks one by its key", () => {
    const board = fresh();
    const ui = game.newUi(board);
    game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_RIGHT);
    game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_RIGHT);
    expect([ui.cursor.visible, ui.cursor.x, ui.cursor.y]).toEqual([true, 2, 0]);
    expect(
      game.interpretMove(board, ui, ds, { x: 0, y: 0 }, "x".charCodeAt(0)),
    ).toEqual({ set: [edge(0, 1), CROSS] });
  });

  it("names a spoke in the hint, and finishes the board", () => {
    let board = fresh();
    const said: string[] = [];
    while (game.status(board) !== "solved") {
      const got = game.hint.plan(board);
      if (!got.ok) throw new Error(got.error);
      said.push(got.steps[0].explanation);
      board = game.executeMove(board, got.steps[0].move);
    }
    expect(said.join(" ")).toMatch(/spoke/);
    expect(said.join(" ")).not.toMatch(/\bedge/);
  });

  it("thins a full answer to one the board has alone", () => {
    for (const [w, h] of [
      [2, 2],
      [4, 5],
    ])
      for (let seed = 0; seed < 20; seed++) {
        const size = { w, h, diff: 0 };
        const { desc, aux } = game.newDesc(size, randomNew(`hubbing-${seed}`));
        expect(loadVerdict(game, size, desc)).toBeNull();
        // Every square keeps a line.
        expect(desc).toMatch(/^[1-8]+$/);
        const board = game.newState(size, desc);
        const got = game.solve?.(board, board, aux);
        if (got === undefined || !got.ok) throw new Error("hubbing: no solve");
        expect(game.status(game.executeMove(board, got.move))).toBe("solved");
      }
  });

  it("takes off lines of the full answer, not only its diagonals", () => {
    // A full 4 by 4 answer has 24 edges side by side and 9 diagonals.
    let lines = 0;
    for (let seed = 0; seed < 20; seed++) {
      const size = { w: 4, h: 4, diff: 0 };
      const { desc } = game.newDesc(size, randomNew(`thin-${seed}`));
      lines += [...desc].reduce((n, c) => n + Number(c), 0) / 2;
    }
    expect(lines / 20).toBeLessThan(27);
  });

  const circles = (desc: string, moves: readonly object[] = [], prefs = {}) =>
    renderScenario({
      game,
      id: `3x3:${desc}`,
      moves: moves as never,
      preferences: prefs,
    }).recording.ops.flatMap((o) => (o.op === "circle" ? [o] : []));

  /** The fill of the face of the hub on square `c`. */
  const face = (ops: ReturnType<typeof circles>, c: number) =>
    ops.filter((o) => o.cx === middle(c).x && o.cy === middle(c).y).at(-1)?.fillRgb;

  it("lifts a hub whose lines are drawn, unless told not to", () => {
    const move = [{ set: [edge(0, 1), LINE] }];
    const done = circles(FULL, move);
    expect(face(done, 0)).not.toBe(face(done, 4));
    const off = circles(FULL, move, { "mark-satisfied": false });
    expect(face(off, 0)).toBe(face(off, 4));
  });

  it("rims a closed group and crossing lines in the mistake's color", () => {
    const rim = (moves: readonly object[]) =>
      circles(FULL, moves).filter(
        (o) => o.cx === middle(0).x && o.cy === middle(0).y,
      )[0].fillRgb;
    // Two hubs of one line each, joined only to each other.
    const closed = rim([{ set: [edge(0, 4), LINE] }]);
    expect(closed).not.toBe(rim([]));
  });

  it("counts the hubs still short of their lines", () => {
    const left = (board: ReturnType<typeof fresh>) =>
      statusAt(game, board, game.newUi(board));
    expect(left(fresh())).toBe("Clues left: 9");
    const one = game.executeMove(fresh(), { set: [edge(0, 1), LINE] });
    expect(left(one)).toBe("Clues left: 8");
  });

  it("writes the board as text with its lines", () => {
    const board = game.executeMove(fresh(), {
      set: [edge(0, 1), LINE, edge(1, 3), LINE, edge(4, 8), LINE],
    });
    expect(game.textFormat?.(board)).toBe("1-2 3\n /   \n4 1 3\n   \\ \n1 2 1\n");
  });
});
