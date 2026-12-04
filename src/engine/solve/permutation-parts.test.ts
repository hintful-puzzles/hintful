/**
 * The parts a staged plan's moves play in their run's technique, read off a
 * segment's moves and the roles the library built it by.
 */

import { describe, expect, it } from "vitest";
import { linedUp, partsOf } from "./permutation-parts.ts";
import type { Role, Segment } from "./permutation-planner.ts";

const segment = (moves: number[], roles: Role[], remainder = false): Segment => ({
  stage: 0,
  moves,
  roles,
  remainder,
});
const kinds = (seg: Segment) =>
  partsOf(seg, 0).map((p) => p(seg.moves.map(() => false)));

describe("a move's part in its run", () => {
  it("reads a cycle and a tuck off the moves that undo each other", () => {
    expect(
      kinds(segment([0, 2, 1, 3], ["first", "second", "firstBack", "secondBack"])),
    ).toEqual([
      { kind: "cycleFirst" },
      { kind: "cycleSecond" },
      { kind: "firstBack" },
      { kind: "secondBack" },
    ]);
    // Cut after the first move back, it is a tuck.
    expect(kinds(segment([0, 2, 1], ["first", "second", "firstBack"]))).toEqual([
      { kind: "tuckLift" },
      { kind: "tuckMiddle", bringsIn: false },
      { kind: "tuckBack" },
    ]);
  });

  it("reads a pair around another as lining it up, and its move back", () => {
    expect(
      kinds(segment([0, 2, 3, 1], ["lineUp", "turn", "turn", "lineBack"])),
    ).toEqual([
      { kind: "lineUp", inner: "tuck", undone: true },
      { kind: "plain", searched: false },
      { kind: "plain", searched: false },
      { kind: "lineBack" },
    ]);
  });

  it("reads a remainder off its own moves, whatever roles it inherits", () => {
    const roles: Role[] = ["swap", "turn", "turn", "lineBack"];
    expect(kinds(segment([0, 2, 3, 1], roles, true))[0]).toEqual({
      kind: "lineUp",
      inner: "tuck",
      undone: true,
    });
  });

  it("starts a swap with its single move, but not where its roles are a remainder's", () => {
    expect(kinds(segment([0], ["swap"]))).toEqual([{ kind: "swapStart" }]);
    expect(kinds(segment([0], ["swap"], true))).toEqual([
      { kind: "plain", searched: false },
    ]);
  });

  it("says which small cycle a move is of, and whether it goes back", () => {
    const roles: Role[] = ["small1", "small2", "small1Back", "small2Back"];
    expect(kinds(segment([0, 2, 4, 6], roles))).toEqual([
      { kind: "small", second: false, back: false },
      { kind: "small", second: true, back: false },
      { kind: "small", second: false, back: true },
      { kind: "small", second: true, back: true },
    ]);
  });

  it("reads a plain move that leaves its piece where it is as lining up what follows", () => {
    const parts = [
      { kind: "plain", searched: false } as const,
      { kind: "tuckLift" } as const,
    ];
    expect(linedUp(parts, [5, 5, 6])[0]).toEqual({
      kind: "lineUp",
      inner: "tuck",
      undone: false,
    });
    expect(linedUp(parts, [5, 4, 6])[0]).toEqual(parts[0]);
  });
});
