/** Marks between two paths, on the `departing` fixture: made, taken off, kept
 * while both paths are there, and compared with the way out. */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import type { PositionMove } from "./board.ts";
import { positionParts } from "./game.ts";
import type { Wait } from "./waits.ts";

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
