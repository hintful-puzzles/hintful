/**
 * A board that is a shape of squares and a game ID of letters, on the
 * `pegging` fixture: a letter each square, and a board type written as a word
 * in the full params with the sides each type takes.
 */

import { describe, expect, it } from "vitest";
import { newDesc } from "../../games/pegs/generator.ts";
import { findFinish } from "../../games/pegs/solver.ts";
import * as pegs from "../../games/pegs/state.ts";
import * as pegging from "../../generated/engine/testing/fixtures/pegging/pegging.compiled.ts";
import { paramsError } from "../game-id/params.ts";
import { randomNew } from "../random/index.ts";
import { encodePosition } from "./desc.ts";
import { positionDeal, positionParts } from "./game.ts";

const game = positionParts("pegging", pegging);
const deal = positionDeal(pegging);
const refusal = (id: string, full = true) =>
  paramsError(game, game.decodeParams(id), full);

describe("a board type written as a word", () => {
  it.each([
    ["7x7", "7x7cross", "7x7"],
    ["7x7cross", "7x7cross", "7x7"],
    ["7x7octagon", "7x7octagon", "7x7"],
    ["5x5random", "5x5random", "5x5"],
  ])("reads %s, and writes %s in a full ID and %s in a brief one", (id, full, brief) => {
    const p = game.decodeParams(id);
    expect(game.encodeParams(p, true)).toBe(full);
    expect(game.encodeParams(p, false)).toBe(brief);
    expect(game.decodeParams(full)).toEqual(p);
  });

  it("is offered on the menu boards that name it", () => {
    expect(game.menu.boards.map((p) => game.encodeParams(p, true))).toEqual([
      "5x7cross",
      "7x7cross",
      "7x7octagon",
      "5x5random",
    ]);
  });

  it.each([
    ["5x7cross", null],
    ["9x9cross", null],
    ["5x5cross", "Cross: width plus height must be at least 12."],
    ["6x7cross", "Cross: width and height must both be odd."],
    ["11x7cross", "Cross: width and height must both be at most 9."],
    ["7x9octagon", "Octagon: width and height must both be at most 7."],
    ["5x7octagon", "Octagon: width and height must both be at least 7."],
    ["3x9random", "Random: width and height must both be at least 4."],
    ["4x4random", null],
  ])("holds a full ID of %s to its type's sides: %s", (id, said) => {
    expect(refusal(id)).toBe(said);
  });

  it("holds a brief ID to no type's sides, which it does not name", () => {
    expect(refusal("6x7", false)).toBeNull();
  });
});

describe("the same IDs as the hand-written Pegs", () => {
  const ids = [
    "5x7",
    "7x7cross",
    "9x9cross",
    "7x7octagon",
    "5x5random",
    "9x9random",
    "6x7cross",
    "5x5cross",
    "7x9octagon",
    "3x9random",
    "4x4random",
  ];

  it.each(ids)("reads, writes and judges %s alike", (id) => {
    const mine = game.decodeParams(id);
    const theirs = pegs.decodeParams(id);
    for (const full of [true, false]) {
      expect(game.encodeParams(mine, full)).toBe(pegs.encodeParams(theirs, full));
      expect(paramsError(game, mine, full) === null).toBe(
        pegs.validateParams(theirs, full) === null,
      );
    }
  });

  it("reads the desc of every menu board as it does", () => {
    for (const p of pegs.menu.boards) {
      const { desc } = newDesc(p, randomNew("pegging"));
      const params = game.decodeParams(pegs.encodeParams(p, true));
      const s = game.newState(params, desc);
      expect(encodePosition(pegging.play.id, p.w, { ...s.board, ...s })).toBe(desc);
      expect([...s.position.grid]).toEqual([...pegs.newState(p, desc).grid]);
    }
  });
});

describe("the board a deal makes", () => {
  const dealt = (p: pegs.PegsParams, seed: string) => {
    const mine = game.decodeParams(pegs.encodeParams(p, true));
    return deal(mine, randomNew(seed)).desc;
  };
  const menu = pegs.menu.boards;
  const holes = (desc: string) => [...desc].filter((c) => c === "H").length;

  it("deals a Cross as the hand-written game does", () => {
    for (const p of menu.filter((b) => b.type === pegs.TYPE_CROSS))
      expect(dealt(p, "cross")).toBe(newDesc(p, randomNew("cross")).desc);
  });

  it("deals an Octagon of its squares with one hole in a solvable class", () => {
    const p = menu.find((b) => b.type === pegs.TYPE_OCTAGON);
    if (p === undefined) throw new Error("no octagon on the menu");
    const shape = (d: string) => [...d].map((c) => (c === "O" ? "O" : "x")).join("");
    const classes = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const desc = dealt(p, `octagon ${i}`);
      expect(shape(desc)).toBe(shape(newDesc(p, randomNew("a")).desc));
      expect(holes(desc)).toBe(1);
      const at = desc.indexOf("H");
      const d = [Math.abs((at % 7) - 3), Math.abs(Math.floor(at / 7) - 3)].sort();
      const cls =
        `${d}` === "0,1" ? 2 : `${d}` === "0,2" ? 1 : `${d}` === "1,3" ? 0 : -1;
      expect(cls).toBeGreaterThanOrEqual(0);
      classes.add(cls);
    }
    expect(classes.size).toBe(3);
  });

  it("deals a Random board as the hand-written game does, from one seed", () => {
    for (const p of menu.filter((b) => b.type === pegs.TYPE_RANDOM))
      for (let i = 0; i < 5; i++)
        expect(dealt(p, `random ${i}`)).toBe(newDesc(p, randomNew(`random ${i}`)).desc);
  });

  it("deals boards the hand-written finish search finishes", () => {
    for (const p of menu)
      for (let i = 0; i < 3; i++) {
        const desc = dealt(p, `finish ${i}`);
        const outcome = findFinish(pegs.newState(p, desc));
        expect(outcome.kind, `${pegs.encodeParams(p, true)} ${desc}`).toBe("found");
      }
  });
});
