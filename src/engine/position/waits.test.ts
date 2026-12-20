/** Marks between two paths, on the `departing` fixture: made, taken off, kept
 * while both paths are there, compared with the way out, and the order a pull
 * of a chain takes. */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import type { PositionMove } from "./board.ts";
import { positionParts } from "./game.ts";
import {
  chainOf,
  falseWaits,
  placePieces,
  toggleWait,
  type Wait,
  waitsLeft,
} from "./waits.ts";

const game = positionParts("departing", departing);
type Move = PositionMove<departing.Move>;

/** Three trains in a row: 3 can leave, 2 waits on 3, and 1 on both. */
const start = () => game.newState(game.decodeParams("6x1"), "rRrRrR");
const played = (...moves: Move[]) => moves.reduce(game.executeMove, start());
const mark = (wait: number, on: number): Wait => ({ wait, on });
const THIRD_LEAVES: Move = { move: "send", a: 5 };

describe("a mark between two paths", () => {
  it("is made whether or not it is so, and the same move takes it off", () => {
    const s = played(mark(3, 1), mark(1, 2));
    expect(s.waits).toEqual([mark(1, 2), mark(3, 1)]);
    expect(game.executeMove(s, mark(3, 1)).waits).toEqual([mark(1, 2)]);
  });

  it("changes nothing else, and is not counted", () => {
    const { waits: _, ...before } = start();
    const { waits: __, ...after } = played(mark(3, 1));
    expect(after).toEqual(before);
  });

  it("leaves the same board in whatever order the marks are made", () => {
    expect(played(mark(1, 3), mark(1, 2), mark(2, 3))).toEqual(
      played(mark(2, 3), mark(1, 2), mark(1, 3)),
    );
  });

  it("goes when either of its paths leaves", () => {
    const s = played(mark(1, 2), mark(1, 3), mark(3, 1), THIRD_LEAVES);
    expect(s.waits).toEqual([mark(1, 2)]);
  });

  it.each<[string, Move[], Wait]>([
    ["of a path on itself", [], mark(1, 1)],
    ["of no path", [], mark(0, 1)],
    ["on no path", [], mark(1, 0)],
    ["on a path that has left", [THIRD_LEAVES], mark(1, 3)],
    ["on a lost board", [{ move: "collide", a: 1 }], mark(1, 2)],
  ])("is refused: %s", (_, moves, refused) => {
    const s = played(...moves);
    expect(() => game.executeMove(s, refused)).toThrow();
  });

  it("comes off a lost board, which takes no new one", () => {
    const s = played(mark(1, 2), { move: "collide", a: 1 });
    expect(game.executeMove(s, mark(1, 2)).waits).toEqual([]);
  });

  it("is refused where the player marks nothing", () => {
    const { waits: _, ...play } = departing.play;
    const on = positionParts("unmarked", {
      ...departing,
      play: { ...play, noMistakes: "None can be." },
    });
    const s = on.newState(on.decodeParams("6x1"), "rRrRrR");
    expect(on.mistakes?.find).toBeUndefined();
    expect(() => on.executeMove(s, mark(1, 2))).toThrow();
  });
});

describe("the marks that are mistakes", () => {
  const mistakes = (s: ReturnType<typeof start>) => game.mistakes?.find?.(s);

  it("are those whose second path is not on the first one's way out", () => {
    // One is on the way out of another whether or not it is the nearest.
    expect(mistakes(played(mark(1, 2), mark(1, 3), mark(2, 3)))).toEqual([]);
    expect(mistakes(played(mark(1, 3), mark(2, 1), mark(3, 1)))).toEqual([
      mark(2, 1),
      mark(3, 1),
    ]);
  });

  it("are never marks that have not been made", () => {
    expect(mistakes(start())).toEqual([]);
  });

  it("are taken off by the moves that clear them, and no other mark is", () => {
    const s = played(mark(1, 3), mark(2, 1), mark(3, 1));
    const cleared = (game.mistakes?.clear?.(s, mistakes(s) ?? []) ?? []).reduce(
      game.executeMove,
      s,
    );
    expect(cleared.waits).toEqual([mark(1, 3)]);
  });
});

describe("the chain a pull takes", () => {
  it("is the path alone where it has no marks", () => {
    expect(chainOf([mark(1, 2)], 3)).toEqual({ order: [3], circle: null });
  });

  it("is every path joined by marks, in either direction, each after those it waits on", () => {
    const waits = [mark(1, 2), mark(4, 2), mark(2, 3), mark(5, 6)];
    for (const from of [1, 2, 3])
      expect(chainOf(waits, from)).toEqual({ order: [3, 2, 1, 4], circle: null });
    // The path pulled goes first where it can.
    expect(chainOf(waits, 4)).toEqual({ order: [3, 2, 4, 1], circle: null });
  });

  it("takes a path that can leave before one its marks free that would snag", () => {
    // 1 and 4 both wait on 2 alone, but 4 is also in 1's way: 1 leaves only
    // once 4 has, which no mark says.
    const waits = [mark(1, 2), mark(4, 2)];
    const leaves = (p: number, gone: readonly number[]) => p !== 1 || gone.includes(4);
    expect(chainOf(waits, 1)).toEqual({ order: [2, 1, 4], circle: null });
    expect(chainOf(waits, 1, leaves)).toEqual({ order: [2, 4, 1], circle: null });
    // Where none can leave, the order is the marks' alone, and the first snags.
    expect(chainOf(waits, 1, () => false)).toEqual({ order: [2, 1, 4], circle: null });
  });

  it("stops at a circle, and names a path on it", () => {
    // 1 waits on the circle 2, 3, 4, which waits on nothing that goes first.
    const waits = [mark(1, 2), mark(2, 3), mark(3, 4), mark(4, 2), mark(5, 1)];
    expect(chainOf(waits, 5)).toEqual({ order: [], circle: 2 });
    expect(chainOf([mark(2, 1), mark(3, 4), mark(4, 3), mark(4, 1)], 2)).toEqual({
      order: [1, 2],
      circle: 3,
    });
  });
});

describe("marks between the places of a list", () => {
  // Four places; the third has left. Place c is piece c + 1.
  const position = { present: Int32Array.of(1, 1, 0, 1) };
  const places = placePieces("present");

  it("number each place one more than its index, while it is there", () => {
    expect([...places.keys(position)]).toEqual([
      [1, 0],
      [2, 1],
      [4, 3],
    ]);
    expect([0, 1, 2, 3].map((c) => places.at(position, c))).toEqual([1, 2, 0, 4]);
    expect(places.first(position, 3)).toBe(-1);
  });

  it("are made between two places there, and go with either", () => {
    expect(toggleWait(places, position, [], mark(1, 4))).toEqual([mark(1, 4)]);
    expect(toggleWait(places, position, [], mark(1, 3))).toBeNull();
    expect(toggleWait(places, position, [], mark(0, 1))).toBeNull();
    expect(waitsLeft(places, position, [mark(1, 3), mark(2, 4)])).toEqual([mark(2, 4)]);
  });

  it("are false where the second is not among what blocks the first", () => {
    // Every place is blocked by the places after it.
    const after = (key: number) => [0, 1, 2, 3].filter((c) => c > key);
    const waits = [mark(1, 4), mark(4, 1)];
    expect(falseWaits(places, position, waits, after)).toEqual([mark(4, 1)]);
  });
});
