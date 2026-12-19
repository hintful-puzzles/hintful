/**
 * A board of linked chains (`play.follow`) on the `stringing` fixture: its
 * numbers and letters, the links the board makes itself, the trail a deal
 * samples and the number and arrow a square its ID writes.
 */

import { describe, expect, it } from "vitest";
import * as stringing from "../../generated/engine/testing/fixtures/stringing/stringing.compiled.ts";
import { COL_ERROR, COL_FLASH, COL_FLASH_LEAD } from "../color/roles.ts";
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
import { type Flash, NO_FLASH, WIN_BODY, WIN_NONE } from "../render/win-wave.ts";
import { seeded } from "../testing/dealt.ts";
import { preferredDrawState } from "../testing/preferred-draw-state.ts";
import { opsOfKind, RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND, renderScenario } from "../testing/render-scenario.ts";
import { expectWinFlashTravels, winFlashRun } from "../testing/win-flash.ts";
import { paramSpaceOf } from "./board.ts";
import { chainSlot, chainsOf } from "./follow/follow.ts";
import { FOLLOW_BORDER } from "./follow/input.ts";
import { fillGame } from "./game.ts";
import { solveBoard } from "./solving.ts";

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
    const num = [...chainSlot.of(board)];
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
      let board = seeded(game, p, `hinted-${seed}`).state;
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

/** A dealt 5x5 board with ends in the corners, and its answer. */
function dealt(seed: string) {
  const p = game.decodeParams("5x5cde");
  const { desc } = game.newDesc(p, randomNew(seed));
  const board = game.newState(p, desc);
  const answer = solveBoard(stringing, board, 0).values;
  if (answer === null) throw new Error("the fixture does not solve");
  return { id: `5x5cde:${desc}`, board, answer };
}

describe("a board of chains drawn", () => {
  it("marks a given\x27s number where its link is not the answer\x27s", () => {
    // A given whose arrow reaches a second square: the live errors leave a
    // given\x27s number alone, so only the mistake check can color it.
    const found = Array.from({ length: 20 }, (_, i) => dealt(`wrong-${i}`))
      .flatMap(({ id, board, answer }) => {
        const chains = chainsOf(stringing, board);
        return [...chains.given].flatMap((given, c) => {
          if (given < 0 || board.values[c] !== 0 || answer[c] <= 1) return [];
          const other = [2, 3, 4, 5].find(
            (d) => d !== answer[c] && chains.target(c, d) >= 0,
          );
          return other === undefined ? [] : [{ id, move: { set: [c, other] } }];
        });
      })
      .at(0);
    if (found === undefined) throw new Error("no given has a second square");
    const scenario = { game, id: found.id, moves: [found.move] };
    const errors = (showMistakes: boolean) =>
      opsOfKind(
        renderScenario({ ...scenario, showMistakes }).recording.ops,
        "text",
      ).filter((o) => o.color === COL_ERROR).length;
    expect(errors(true)).toBeGreaterThan(errors(false));
  });

  const { board, answer } = dealt("flash");
  const won = game.executeMove(board, {
    set: [...answer].flatMap((d, c) => (board.fixed[c] ? [] : [c, d])),
  });
  const nums = [...chainSlot.of(won)];
  const drawState = () => preferredDrawState(game, won);
  const frameOf = (ds: ReturnType<typeof drawState>, flash: Flash) => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, ds, {
      prev: null,
      state: won,
      dir: 1,
      ui: game.newUi(won),
      animTime: 0,
      flash,
    });
    return dr.ops;
  };

  it("lights the squares in the order of their numbers on a win", () => {
    const tones = new Set<number>();
    /** Each square\x27s surface in a frame drawn from nothing. */
    const surfaces = (flash: Flash): number[] => {
      const ds = drawState();
      const out: number[] = new Array(nums.length).fill(-1);
      const ts = ds.tileSize;
      for (const o of opsOfKind(frameOf(ds, flash), "rect")) {
        if (o.w !== ts || o.h !== ts) continue;
        const i = ((o.y - FOLLOW_BORDER) / ts) * 5 + (o.x - FOLLOW_BORDER) / ts;
        if (out[i] < 0) out[i] = o.color;
      }
      return out;
    };
    const lit = (frame: number[]): number[] =>
      frame.flatMap((color, i) => {
        if (color !== COL_FLASH && color !== COL_FLASH_LEAD) return [];
        tones.add(color);
        return [i];
      });
    expect(lit(surfaces(NO_FLASH))).toEqual([]);
    const run = winFlashRun(surfaces, lit, 60);
    expectWinFlashTravels(run, nums.length, (i) => nums[i]);
    expect(tones).toEqual(new Set([COL_FLASH, COL_FLASH_LEAD]));
  });

  it("draws the route between the lit numbers, and takes it off after", () => {
    // A highlight on the stretch from 3 to 5.
    const flash: Flash = {
      time: 0,
      winning: true,
      win: (position) => (position >= 3 && position <= 5 ? WIN_BODY : WIN_NONE),
    };
    const ds = drawState();
    const ts = ds.tileSize;
    const center = (num: number) => {
      const i = nums.indexOf(num);
      return {
        x: FOLLOW_BORDER + (i % 5) * ts + ts / 2,
        y: FOLLOW_BORDER + Math.floor(i / 5) * ts + ts / 2,
      };
    };
    /** Whether a point lies on the line from number k\x27s square to k + 1\x27s. */
    const onLink = (k: number, x: number, y: number): boolean => {
      const a = center(k);
      const b = center(k + 1);
      const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      return (
        Math.abs(cross) < ts &&
        Math.min(a.x, b.x) - 0.5 <= x &&
        x <= Math.max(a.x, b.x) + 0.5 &&
        Math.min(a.y, b.y) - 0.5 <= y &&
        y <= Math.max(a.y, b.y) + 0.5
      );
    };
    const route = opsOfKind(frameOf(ds, flash), "line").filter(
      (o) => o.color === COL_FLASH,
    );
    const along = (k: number, o: (typeof route)[number]) =>
      onLink(k, o.x1, o.y1) && onLink(k, o.x2, o.y2);
    for (const o of route)
      expect(
        [3, 4].some((k) => along(k, o)),
        "a piece off the lit links",
      ).toBe(true);
    for (const k of [3, 4]) expect(route.some((o) => along(k, o))).toBe(true);

    const after = frameOf(ds, NO_FLASH);
    const squares = opsOfKind(after, "rect").filter((o) => o.w === ts && o.h === ts);
    expect(new Set(squares.map((o) => `${o.x},${o.y}`)).size).toBe(nums.length);
    expect(opsOfKind(after, "line").filter((o) => o.color === COL_FLASH)).toEqual([]);
  });
});
