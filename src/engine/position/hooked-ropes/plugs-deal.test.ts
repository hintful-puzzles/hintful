/** The deal of a board whose ropes' ends are to be brought home, and of ends
 * that cannot be moved: what each keeps, and that the search finishes it. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../../random/index.ts";
import { hookedLayers, hookedOf, taskOf } from "./layers.ts";
import { crowded } from "./readable.ts";
import { finishing, isTakeOut, played } from "./search.ts";
import { type Ropes, type RopesAsked, ropesStart } from "./start.ts";
import { awayFrom, entangled, finishedBy, type Homes, mayMove } from "./task.ts";

const START: Ropes = { ropes: "peg", tangle: "tangle", homes: "home", fixed: "fixed" };

/** The board and task of a start dealt as `asked`, by `seed`. */
function dealt(asked: RopesAsked, seed: number) {
  const position = ropesStart(START, asked, randomNew(`plugs ${seed}`));
  const board = hookedOf(asked.w, position["peg"], position["tangle"]);
  return { position, board, task: taskOf({ ...START, pegs: "peg" }, position) };
}

const SIX = [0, 1, 2, 3, 4, 5];

describe("a start whose ends are to be brought home", () => {
  const asked = { w: 5, h: 6, ropes: 5, homes: true, fixed: 0 };
  const deals = SIX.map((seed) => dealt(asked, seed));

  it("is plain to read, each rope with two sockets, and about half of the ends away", () => {
    for (const { board, task } of deals) {
      expect(crowded(board)).toBeNull();
      const homes = task.homes as Homes;
      for (const a of board.ropes.keys())
        expect(homes.filter((of) => of === a)).toHaveLength(2);
      expect(Math.abs(awayFrom(board, homes) - asked.ropes)).toBeLessThanOrEqual(1);
      expect(entangled(board)).toBe(true);
    }
  });

  it("is finished by the search in more moves than ends are away, no rope taken out", () => {
    for (const { board, task } of deals) {
      const out = finishing(board, 400, task);
      if (out.kind !== "found") throw new Error(out.kind);
      expect(out.line.some(isTakeOut)).toBe(false);
      expect(out.line.length).toBeGreaterThan(awayFrom(board, task.homes as Homes));
      expect(finishedBy(task, out.line.reduce(played, board))).toBe(true);
    }
  });
});

describe("ends that cannot be moved", () => {
  it.each([
    ["none", 0, 0],
    ["half of the ropes, rounded,", 0.5, 3],
    ["every rope", 1, 5],
  ])("are one end each of %s", (_, fixed, count) => {
    for (const homes of [false, true]) {
      const { board, task } = dealt({ w: 5, h: 6, ropes: 5, homes, fixed }, 1);
      const held = board.ropes.map((_r, a) => task.fixed[a] ?? null);
      expect(held.filter((end) => end !== null)).toHaveLength(count);
    }
  });

  it("are in a socket of their own rope, where ropes have them", () => {
    for (const seed of SIX) {
      const { board, task } = dealt(
        { w: 5, h: 6, ropes: 5, homes: true, fixed: 1 },
        seed,
      );
      for (const [a, rope] of board.ropes.entries())
        expect(task.homes?.[rope?.ends[task.fixed[a] as 0 | 1] ?? -1]).toBe(a);
    }
  });

  it.each([true, false])(
    "are moved by no line the search finds, sockets %s",
    (homes) => {
      for (const seed of SIX) {
        const { board, task } = dealt({ w: 5, h: 6, ropes: 5, homes, fixed: 1 }, seed);
        const out = finishing(board, 400, task);
        if (out.kind !== "found") throw new Error(out.kind);
        const ends = out.line.flatMap((m) => (isTakeOut(m) ? [] : [m]));
        expect(ends.length).toBeGreaterThan(0);
        expect(ends.every((m) => mayMove(task, m))).toBe(true);
        expect(finishedBy(task, out.line.reduce(played, board))).toBe(true);
      }
    },
  );
});

describe("the layers of a board of ropes", () => {
  it("hold its sockets and fixed ends, and give them back", () => {
    const { position, board } = dealt(
      { w: 4, h: 4, ropes: 3, homes: true, fixed: 1 },
      2,
    );
    expect(hookedLayers(board).peg).toEqual(position["peg"]);
    const on = Array.from(position["fixed"], (v, s) => (v === 1 ? s : -1));
    // A peg is `2 * r + e + 1` and a socket `r + 1`.
    for (const s of on.filter((c) => c >= 0))
      expect(position["home"][s]).toBe(Math.ceil(position["peg"][s] / 2));
  });
});
