/**
 * The position board, on the `stepping` fixture: a piece that steps to a
 * square beside it, on a 3x2 board whose square 1 is a pit. A step starts
 * where the last one ended, so a line of two is legal only played in turn.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../generated/engine/testing/fixtures/stepping/stepping.compiled.ts";
import { type PositionMove, type PositionState, positionPlay } from "./board.ts";
import { positionParts } from "./game.ts";

type State = PositionState<stepping.Position, stepping.Dealt>;

const game = positionPlay("stepping", stepping);

const step = (a: number, b: number): stepping.Move => ({ move: "step", a, b });

const position: stepping.Position = {
  piece: Int32Array.of(1, 0, 0, 0, 0, 0),
  pit: Int32Array.of(0, 1, 0, 0, 0, 0),
};

const start: State = {
  board: { w: 3, h: 2, dealt: { back: 1 }, variations: [], par: null, target: null },
  position,
  count: 0,
  carried: null,
  slid: null,
  block: null,
  waits: [],
  via: [],
  start: position,
};

/** A move as a save holds it, which nothing has checked. */
const saved = (raw: unknown) => raw as PositionMove<stepping.Move>;

describe("a move on the position board", () => {
  it("is played by the compiled rules, counted, and leaves its state as it was", () => {
    const next = game.executeMove(start, step(0, 3));
    expect([...next.position.piece]).toEqual([0, 0, 0, 1, 0, 0]);
    expect(next.count).toBe(1);
    expect([...start.position.piece]).toEqual([1, 0, 0, 0, 0, 0]);
    expect(start.count).toBe(0);
  });

  it("shares the board and every layer it does not assign", () => {
    const next = game.executeMove(start, step(0, 3));
    expect(next.board).toBe(start.board);
    expect(next.position.pit).toBe(start.position.pit);
    expect(next.position.piece).not.toBe(start.position.piece);
  });

  it.each([
    ["not beside the piece", step(0, 5)],
    ["from a square without the piece", step(4, 5)],
    ["off the board", step(0, -3)],
    ["of a name the rules lack", { move: "jump", a: 0, b: 3 }],
    ["that is null", null],
    ["that is a word", "step"],
    ["that is a line of no list", { line: 3 }],
    ["that is a line holding null", { line: [null] }],
  ])("is refused where a save holds one %s", (_, raw) => {
    expect(() => game.executeMove(start, saved(raw))).toThrow(
      /^stepping: executeMove: unrecognized /,
    );
    expect([...start.position.piece]).toEqual([1, 0, 0, 0, 0, 0]);
  });
});

describe("a line on the position board", () => {
  it("is played a move at a time, each from where the last ended", () => {
    const line = [step(0, 3), step(3, 4), step(4, 5)];
    const end = game.executeMove(start, { line });
    const states = [start];
    for (const m of line) states.push(game.executeMove(states[states.length - 1], m));
    // The same as the moves one at a time, and it keeps the positions between.
    expect(end).toEqual({
      ...states[3],
      via: [states[1].position, states[2].position],
    });
    expect([...end.position.piece]).toEqual([0, 0, 0, 0, 0, 1]);
    expect(end.count).toBe(3);
    expect(game.status(end)).toBe("solved");
  });

  it("is refused at its first move that is illegal where it is played", () => {
    // The second is legal on the first position, and not after the first.
    const line = [step(0, 3), step(0, 1)];
    expect(game.rulesOf(start).legal(start.position, line[1])).toBe(true);
    expect(() => game.executeMove(start, { line })).toThrow(
      'stepping: executeMove: unrecognized {"move":"step","a":0,"b":1}',
    );
  });

  it("stops where the rules say the game is lost", () => {
    const line = [step(0, 1), step(1, 4)];
    expect(() => game.executeMove(start, { line })).toThrow(/unrecognized/);
  });
});

describe("what the position board says of a state", () => {
  it("is the rules' finish and loss", () => {
    expect(game.status(start)).toBe("ongoing");
    expect(game.status(game.executeMove(start, step(0, 1)))).toBe("lost");
  });

  it("and the description's callouts, on its own cells", () => {
    const end = game.executeMove(start, {
      line: [step(0, 3), step(3, 4), step(4, 5)],
    });
    const { callouts } = positionParts("stepping", stepping);
    expect(callouts(end).map((c) => c?.text)).toEqual([
      "The piece is on the last square.",
    ]);
  });
});
