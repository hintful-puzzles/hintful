/**
 * Pieces of several cells on the position board, on the `hauling` fixture:
 * crates hauled whole, a square at a time, round walls and each other.
 */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import {
  type PositionModule,
  type PositionMove,
  type PositionState,
  positionPlay,
} from "./board.ts";
import { type CarryingMove, onlyAxis, reachOf } from "./journey.ts";

type State = PositionState<hauling.Position, hauling.Dealt>;
type Module = PositionModule<
  hauling.Position,
  hauling.Move,
  hauling.Dealt,
  hauling.DeadEndId
>;

const CARRYING: CarryingMove = hauling.play.gesture;

const game = positionPlay("hauling", hauling, { carrying: CARRYING });

/** A board of rows: a crate's digit, `#` a wall and `.` an empty square. */
function board(...rows: string[]): State {
  const squares = [...rows.join("")];
  const position: hauling.Position = {
    wall: Int32Array.from(squares, (c) => (c === "#" ? 1 : 0)),
    crate: Int32Array.from(squares, (c) => (c === "#" || c === "." ? 0 : Number(c))),
  };
  return {
    board: {
      w: rows[0].length,
      h: rows.length,
      dealt: {},
      variations: [],
      par: null,
      target: null,
    },
    position,
    count: 0,
    carried: null,
    slid: null,
    block: null,
    waits: [],
    via: [],
    start: position,
  };
}

const reach = (s: State, hold: number, on = game) =>
  reachOf(CARRYING, on.rulesOf(s), on.spaceOf(s), s.position, hold);

const reached = (s: State, hold: number): number[] =>
  [...reach(s, hold).keys()].sort((a, b) => a - b);

const haul = (a: number, n: number): hauling.Move => ({ move: "haul", a, n });

describe("the one axis a piece goes along", () => {
  /** The hauling rules, a crate going only toward the neighbors `may` says. */
  const axis = (s: State, may: (a: number, n: number) => boolean, hold = 5) => {
    const rules = game.rulesOf(s);
    const kept = {
      ...rules,
      legal: (p: hauling.Position, m: hauling.Move) =>
        may(m.a, m.n) && rules.legal(p, m),
    };
    return onlyAxis(CARRYING, kept, game.spaceOf(s), s.position, hold);
  };
  const open = board("....", ".1..", "....");

  it("is the row or the column its rules keep it to, and else none", () => {
    expect(axis(open, (a, n) => Math.abs(n - a) === 1)).toBe("row");
    expect(axis(open, (a, n) => Math.abs(n - a) === 4)).toBe("column");
    expect(axis(open, () => true)).toBeNull();
    expect(axis(open, () => false)).toBeNull();
  });

  it("is told from one way alone, as at the board's edge", () => {
    expect(axis(open, (a, n) => n === a + 1)).toBe("row");
    expect(axis(open, (a, n) => n === a - 4)).toBe("column");
  });
});

describe("where a held piece can be taken", () => {
  it("is round corners, through the squares it leaves, and where it began", () => {
    // Crate 1 goes right and then down; its first square is its left one.
    expect(reached(board("11..", "##..", "##.."), 0)).toEqual([0, 1, 2, 6, 10]);
  });

  it("is nowhere that one of its squares cannot go", () => {
    // Below crate 1 its left square is clear and its right one is not.
    expect(reached(board("11", ".2"), 0)).toEqual([0]);
    expect(reached(board("11", ".#"), 0)).toEqual([0]);
    expect(reached(board("11", ".."), 0)).toEqual([0, 2]);
  });

  it("is not a place beyond another piece, however empty", () => {
    expect(reached(board("1.2..", "#####"), 0)).toEqual([0, 1]);
  });

  it("takes a bent piece by its first square, which need not be its left", () => {
    // Its first square has nothing to its left, and its second has no room.
    expect(reached(board(".1.", "11.", "..."), 1)).toEqual([1, 2, 4, 5]);
  });

  it("is nothing for a cell that is not the first of a piece", () => {
    const s = board("11.", "#..");
    for (const hold of [1, 2, 3, -1, 6, 0.5]) expect(reached(s, hold)).toEqual([]);
  });

  it("is refused where the rules' move takes only part of a piece", () => {
    const split: Module = {
      ...hauling,
      rules: (sp, dealt, variations) => ({
        ...hauling.rules(sp, dealt, variations),
        play: (p, { a, n }) => {
          const crate = p.crate.slice();
          crate[n] = crate[a];
          crate[a] = 0;
          return { ...p, crate };
        },
      }),
    };
    const on = positionPlay("split", split, { carrying: CARRYING });
    expect(() => reach(board("11", ".."), 0, on)).toThrow(
      "haul: piece 1 is not taken whole",
    );
  });

  it("is refused where the rules' move changes another piece too", () => {
    const meddling: Module = {
      ...hauling,
      rules: (sp, dealt, variations) => {
        const rules = hauling.rules(sp, dealt, variations);
        return {
          ...rules,
          play: (p, m) => {
            const next = rules.play(p, m);
            return { ...next, crate: next.crate.map((v) => (v === 2 ? 0 : v)) };
          },
        };
      },
    };
    const on = positionPlay("meddling", meddling, { carrying: CARRYING });
    expect(() => reach(board("1.2"), 0, on)).toThrow(
      "haul: piece 1 is not taken whole",
    );
  });
});

describe("a journey on the position board", () => {
  const start = board("11..", "##..", "##.2");

  it("is the line of moves that brings the piece there, counted once", () => {
    const line = [haul(0, 1), haul(1, 2), haul(2, 6)];
    const end = game.executeMove(start, { hold: 0, to: 6 });
    expect(end.position).toEqual(game.executeMove(start, { line }).position);
    expect([...end.position.crate]).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 2]);
    expect(end.count).toBe(1);
    expect(end.board).toBe(start.board);
    expect([...start.position.crate]).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
  });

  it("is played in a line, each from where the last ended", () => {
    const out = board("1.", "2.");
    const line = [
      { hold: 0, to: 3 },
      { hold: 2, to: 0 },
    ];
    const end = game.executeMove(out, { line });
    expect([...end.position.crate]).toEqual([2, 0, 0, 1]);
    expect(end.count).toBe(2);
    expect(game.status(end)).toBe("solved");
    // Crate 2's place is crate 1's until the first is played.
    expect(() => game.executeMove(out, line[1])).toThrow(/unrecognized/);
  });

  it("counts a piece's journeys in a row once, and not at all once it is back", () => {
    const s = board("1..", "2..");
    const counts = (...line: PositionMove<hauling.Move>[]): number[] => {
      let at = s;
      return line.map((m) => {
        at = game.executeMove(at, m);
        return at.count;
      });
    };
    const on = { hold: 0, to: 1 };
    const further = { hold: 1, to: 2 };
    expect(counts(on, further, { hold: 2, to: 0 })).toEqual([1, 1, 0]);
    // Back, it begins again.
    expect(counts(on, { hold: 1, to: 0 }, on)).toEqual([1, 0, 1]);
    // Another piece's journey in between ends the row.
    expect(counts(on, { hold: 3, to: 4 }, further)).toEqual([1, 2, 3]);
    expect(counts(on, { hold: 3, to: 4 }, { hold: 4, to: 3 })).toEqual([1, 2, 1]);
  });

  it("counts a line's journeys as it counts them one by one", () => {
    const s = board("1..", "2..");
    const line = [
      { hold: 0, to: 1 },
      { hold: 1, to: 2 },
    ];
    expect(game.executeMove(s, { line }).count).toBe(1);
    const gone = game.executeMove(s, line[0]);
    expect(game.executeMove(gone, { line: [line[1]] }).count).toBe(1);
    // Crate 2 is last taken to where crate 1 is at the start, and is not the
    // crate taken from there.
    const swapped = game.executeMove(gone, { hold: 3, to: 0 });
    const again = game.executeMove(swapped, { line: [line[0]], restart: true });
    expect([again.count, again.carried]).toEqual([1, { from: 0, at: 1 }]);
  });

  it("counts a move that is no journey apart from one", () => {
    const s = game.executeMove(board("1..", "2.."), { hold: 0, to: 1 });
    const moved = game.executeMove(s, haul(1, 2));
    expect([moved.count, moved.carried]).toEqual([2, null]);
    expect(game.executeMove(moved, { hold: 2, to: 0 }).count).toBe(3);
  });

  it.each([
    ["to where it began", { hold: 0, to: 0 }],
    ["to a place out of reach", { hold: 0, to: 10 }],
    ["off the board", { hold: 0, to: 12 }],
    ["of no piece", { hold: 2, to: 3 }],
    ["from a square that is not its piece's first", { hold: 1, to: 2 }],
    ["held by a word", { hold: "0", to: 1 }],
    ["to nowhere", { hold: 0 }],
    ["of nothing", {}],
  ])("is refused where a save holds one %s", (_, raw) => {
    expect(() => game.executeMove(start, raw as PositionMove<hauling.Move>)).toThrow(
      /^hauling: executeMove: unrecognized /,
    );
  });

  it("is refused on a board whose pieces take none", () => {
    const still = positionPlay("hauling", hauling);
    expect(() => still.executeMove(start, { hold: 0, to: 1 })).toThrow(
      /^hauling: executeMove: unrecognized /,
    );
  });
});
