/**
 * A board of turned pieces (`play.turns`) on the `turning` fixture: the ID of
 * wires and walls, the sides a lock, a note and a wall record and the rules
 * read, the board judged as its squares are turned, Solve, Reveal and the
 * mistake check over turns and locks, and the deal of each tier.
 */

import { describe, expect, it } from "vitest";
import * as turning from "../../../generated/engine/testing/fixtures/turning/turning.compiled.ts";
import { setDealValue } from "../../game-id/settings/setting.ts";
import { computeLoops } from "../../mechanics/wire-loops.ts";
import { randomNew } from "../../random/index.ts";
import { liveErrors } from "../../render/live-errors.ts";
import {
  clearMistakes,
  findMistakes,
  revealTurn,
  rulesOf,
  solve,
  status,
} from "../answer.ts";
import { type FillBoard, spaceOf } from "../board.ts";
import { dealFill } from "../deal.ts";
import { encodeDesc } from "../desc.ts";
import { applyEdit, type Edit } from "../edit.ts";
import type { FillParams } from "../game-id.ts";
import { newStateOf } from "../new-state.ts";
import { searchBoard } from "../search.ts";
import { solveBoard } from "../solving.ts";
import { LOCKED, NO_WIRE, turnedOf, WIRE } from "./turning.ts";

const load = newStateOf(turning);
const params = (wrap: number): FillParams => ({
  w: 3,
  h: 3,
  diff: 0,
  sizes: { wrap },
});

/** A comb: a spine down the middle column and a dead end each side of it,
 * which only that network joins. The top left dead end is dealt turned down. */
const DESC = "8d41f4174";
const board = () => load(params(0), DESC);
type Board = ReturnType<typeof board>;

const edit = (b: Board, e: Edit): Board => applyEdit(turning, b, e);
/** The side between squares `a` and `z`. */
const side = (b: Board, a: number, z: number) => spaceOf(turning, b).edgeOf(a, z);
const reading = { blank: null } as Parameters<typeof status>[1];
const judged = (b: Board) => status(turning, reading, b);
const recorded = (b: Board) => rulesOf(turning).grid(b) as Int16Array;

describe("a board of turned pieces", () => {
  it("reads each square's piece and start, and writes the same ID back", () => {
    const b = board();
    expect(Array.from(turnedOf(b).tiles)).toEqual([8, 13, 4, 1, 15, 4, 1, 7, 4]);
    expect(Array.from((b.dealt as turning.Dealt).piece.valueAt)).toEqual([
      1, 4, 1, 1, 5, 1, 1, 4, 1,
    ]);
    const sizes = { w: 3, h: 3 };
    const sp = spaceOf(turning, b);
    expect(
      encodeDesc(turning, turning.deal, sp, b.dealt as turning.Dealt, {
        squares: sizes,
      }),
    ).toBe(DESC);
    // A wrapping board writes walls on the sides round its edge too.
    const walled = "8vd41hf4174v";
    const w = load(params(1), walled);
    const wsp = spaceOf(turning, w);
    expect(wsp.edges.length).toBe(18);
    expect(
      encodeDesc(turning, turning.deal, wsp, w.dealt as turning.Dealt, {
        squares: sizes,
      }),
    ).toBe(walled);
    // Each wall is a side no wire crosses, which no note changes.
    expect(w.values.filter((v) => v === NO_WIRE).length).toBe(3);
    expect(() => edit(w, { set: [side(w, 0, 1), WIRE] })).toThrow("fixed");
  });

  it("is solved by the way its squares are turned, whatever is recorded", () => {
    const b = board();
    expect(judged(b)).toBe("ongoing");
    const done = edit(b, { turn: [0, 1] });
    expect(judged(done)).toBe("solved");
    expect(turnedOf(done).spun).toEqual([0, 1]);
    const noted = edit(done, { set: [side(done, 0, 1), NO_WIRE] });
    expect(judged(noted)).toBe("solved");
    expect(turnedOf(noted).spun).toBeNull();
  });

  it("takes no wire across a wall", () => {
    // The top left dead end walled off the square to its right.
    const b = load(params(0), "8vd41f4174");
    expect(judged(edit(b, { turn: [0, 1] }))).toBe("ongoing");
  });

  it("records a locked square's sides and a note, a lock first", () => {
    let b = edit(board(), {
      set: [side(board(), 0, 3), WIRE, side(board(), 0, 1), WIRE],
    });
    expect(recorded(b)[side(b, 0, 3)]).toBe(WIRE);
    expect(recorded(b)[side(b, 0, 1)]).toBe(WIRE);
    // The top left square locked as dealt, pointing down, not right.
    b = edit(b, { lock: [0, 1] });
    expect(recorded(b)[side(b, 0, 1)]).toBe(NO_WIRE);
    expect(recorded(b)[side(b, 0, 3)]).toBe(WIRE);
    expect(turnedOf(b).tiles[0] & LOCKED).toBe(LOCKED);
    expect(() => edit(b, { turn: [0, 1] })).toThrow("locked");
  });

  it("shows a broken rule where the recorded sides break it", () => {
    const b = board();
    const rules = rulesOf(turning);
    expect(liveErrors(rules, b).at.some((v) => v !== 0)).toBe(false);
    // A dead end noted with a wire on both its sides.
    const both = edit(b, {
      set: [side(b, 0, 1), WIRE, side(b, 0, 3), WIRE],
    });
    expect(liveErrors(rules, both).clues.get("piece")).toBeDefined();
  });

  it("flags a wrong lock and a wrong note, and clears them", () => {
    const b = edit(board(), {
      lock: [0, 1],
      set: [side(board(), 0, 3), WIRE],
    });
    const mistakes = findMistakes(turning, b);
    expect(mistakes.map((m) => [m.kind, m.cell])).toEqual([
      ["lock", 0],
      ["value", side(b, 0, 3)],
    ]);
    let cleared: FillBoard = b;
    for (const m of clearMistakes(turning, b, mistakes))
      cleared = edit(cleared, m as Edit);
    expect(findMistakes(turning, cleared)).toEqual([]);
    expect(turnedOf(cleared).tiles[0]).toBe(8);
  });

  it("solves by turning and locking every square", () => {
    const b = edit(board(), { lock: [0, 1] });
    const solved = solve(turning, board(), b);
    if (!solved.ok) throw new Error(solved.error);
    const done = edit(b, solved.move);
    expect(judged(done)).toBe("solved");
    expect(turnedOf(done).tiles.every((t) => (t & LOCKED) !== 0)).toBe(true);
  });

  it("reveals a square turned wrong before one merely unlocked", () => {
    // The top right dead end, the third square, is the one dealt turned.
    const b = load(params(0), "1d81f4174");
    const first = revealTurn(turning, b, edit(b, { turn: [2, -1] }));
    expect(first).toEqual({ turn: [2, -1], lock: [2, 1] });
  });

  it("reveals one square: the first turned wrong, else the first unlocked", () => {
    const solved = edit(board(), { turn: [0, 1] });
    const first = revealTurn(turning, board(), solved);
    if (first === null) throw new Error("nothing to reveal");
    const once = edit(board(), first);
    expect(judged(once)).toBe("solved");
    expect(
      [...turnedOf(once).tiles].map((t) => t & LOCKED).filter(Boolean),
    ).toHaveLength(1);
    const next = revealTurn(turning, once, solved);
    expect(next?.lock).toEqual([1, 1]);
  });
});

/** Deals the board of `seed`, `wall` of the unwired sides walled. */
function deal(w: number, wrap: number, diff: number, wall: number, seed: string) {
  const p: FillParams = { w, h: w, diff, sizes: { wrap } };
  setDealValue(p, "barriers", wall);
  const { desc, aux } = dealFill(turning, turning.deal, p, randomNew(seed));
  return { b: load(p, desc), aux };
}

/** The sides of `b`'s edges, and how many a wall crosses. */
function walls(b: Board) {
  return {
    sides: spaceOf(turning, b).edges.length,
    walled: (b.dealt as turning.Dealt).wall.at.length,
  };
}

describe("the deal of turned pieces", () => {
  const SEEDS = ["a", "b", "c", "d"];

  it("deals an Easy board the ladder finishes, turned, with no loop", () => {
    for (const wrap of [0, 1])
      for (const seed of SEEDS) {
        const { b, aux } = deal(5, wrap, 0, 0, seed);
        expect(solveBoard(turning, b, 0).verdict).toBe("solved");
        expect(judged(b)).toBe("ongoing");
        const { tiles } = turnedOf(b);
        expect(computeLoops(5, 5, tiles, null).every((v) => v === 0)).toBe(true);
        // The answer beside it turns the board it deals into one network.
        const solved = solve(turning, b, b, aux);
        if (!solved.ok) throw new Error(solved.error);
        expect(judged(edit(b, solved.move))).toBe("solved");
      }
  });

  it("walls the asked share of the sides the network leaves unwired", () => {
    // A tree on 25 squares wires 24 sides.
    expect(walls(deal(5, 0, 0, 0, "a").b)).toEqual({ sides: 40, walled: 0 });
    expect(walls(deal(5, 0, 0, 1, "a").b)).toEqual({ sides: 40, walled: 16 });
    expect(walls(deal(5, 1, 0, 0.5, "a").b)).toEqual({ sides: 50, walled: 13 });
  });

  it("deals an Unreasonable board of one answer the ladder stops short of", () => {
    for (const seed of SEEDS) {
      const { b } = deal(5, 0, 1, 0, seed);
      expect(solveBoard(turning, b, 0).verdict).toBe("unsolved");
      expect(searchBoard(turning, b).kind).toBe("one");
    }
  });
});
