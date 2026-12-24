/** The deal of a board of hooked ropes: what it keeps, that it varies, and
 * that a seed deals one board. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../../random/index.ts";
import { randomlyMoved, ropeBoard } from "../../testing/ropes.ts";
import { blockedHooks, hooksIn } from "./blocked.ts";
import { freeRopes, timesCrossed } from "./board.ts";
import {
  DEALT_CROSSINGS,
  type HookedDeal,
  hookedStart,
  leastLine,
  mostFree,
  straightRopes,
} from "./deal.ts";
import { hookedOn } from "./pull.ts";
import { bunched, coveredHoles, crowded } from "./readable.ts";
import { finishing, isTakeOut, played } from "./search.ts";

const DEAL: HookedDeal = { w: 4, h: 6, ropes: 4 };

describe("straightRopes", () => {
  it("lays straight ropes, their ends in holes of their own, plain to read", () => {
    for (let seed = 0; seed < 50; seed++) {
      const board = straightRopes(DEAL, randomNew(`straight ${seed}`));
      const ends = board.ropes.flatMap((r) => r?.ends ?? []);
      expect(new Set(ends).size).toBe(2 * DEAL.ropes);
      expect(board.ropes.every((r) => r?.bends.length === 0)).toBe(true);
      expect(crowded(board)).toBeNull();
    }
  });
});

describe("hookedStart", () => {
  const deals = Array.from({ length: 10 }, (_, seed) =>
    hookedStart(DEAL, randomNew(`deal ${seed}`)),
  );

  it("deals a board plain to read, no pair crossed more than a hook does, that the search clears in as many moves as its ropes ask", () => {
    for (const board of deals) {
      expect(freeRopes(board).length).toBeLessThanOrEqual(mostFree(DEAL.ropes));
      expect(crowded(board)).toBeNull();
      for (const a of board.ropes.keys())
        for (const b of board.ropes.keys())
          expect(a < b ? timesCrossed(board, a, b) : 0).toBeLessThanOrEqual(
            DEALT_CROSSINGS,
          );
      const out = finishing(board, 100);
      if (out.kind !== "found") throw new Error(out.kind);
      const ends = out.line.filter((m) => !isTakeOut(m)).length;
      expect(ends).toBeGreaterThanOrEqual(leastLine(DEAL.ropes));
    }
  });

  it("deals boards with a hook no one move undoes, to be found the way to", () => {
    // The owner's playtest: every hook came undone by itself, in any order.
    const parts = deals.map((board) => {
      const hooks = hooksIn(board);
      const blocked = blockedHooks(board, hooks);
      expect(blocked).toBeGreaterThan(0);
      return blocked / hooks.length;
    });
    // Dealt for the number of their hooks alone, 0.07 of them were.
    expect(parts.reduce((n, p) => n + p, 0) / parts.length).toBeGreaterThan(0.25);
  });

  it("deals boards the search still clears after moves at random", () => {
    for (const [seed, board] of deals.entries()) {
      const rng = randomNew(`astray ${seed}`);
      let at = board;
      for (let k = 0; k < 8; k++) {
        at = randomlyMoved(at, rng);
        expect(finishing(at, 400).kind, `deal ${seed}, move ${k + 1}`).toBe("found");
      }
    }
  });

  it("deals boards whose lines seldom put an end in a hole a rope covers", () => {
    // Chosen by the line alone, four moves in ten did, and a player cannot see
    // whether the end would tangle there.
    let [covered, ends] = [0, 0];
    for (const board of deals) {
      const out = finishing(board, 100);
      if (out.kind !== "found") throw new Error(out.kind);
      let at = board;
      for (const move of out.line) {
        if (!isTakeOut(move)) {
          ends++;
          if (coveredHoles(at)[move.to]) covered++;
        }
        at = played(at, move);
      }
    }
    expect(ends).toBeGreaterThan(25);
    expect(covered).toBeLessThan(ends / 8);
  });

  it("deals a large board, longer to clear", () => {
    const large = { w: 6, h: 8, ropes: 8 };
    const out = finishing(hookedStart(large, randomNew("large 5")), 100);
    if (out.kind !== "found") throw new Error(out.kind);
    expect(out.line.filter((m) => !isTakeOut(m)).length).toBeGreaterThanOrEqual(5);
  });

  it("varies which ropes are hooked on which", () => {
    // The ropes by how many each is hooked on, whatever their numbers and
    // places: a chain, a star, two pairs.
    const kinds = new Set(
      deals.map((b) =>
        hookedOn(b)
          .map((on) => on.size)
          .sort()
          .join(""),
      ),
    );
    expect(kinds.size).toBeGreaterThan(1);
  });

  it("deals one board for one seed", () => {
    expect(hookedStart(DEAL, randomNew("deal 0"))).toEqual(deals[0]);
  });
});

describe("what a deal reads a board by", () => {
  it("finds a rope over a peg hard to read, and one clear of it not", () => {
    const down = [5, 13] as const;
    expect(crowded(ropeBoard(4, 4, [[0, 3], down], ""))).toBeNull();
    expect(crowded(ropeBoard(4, 4, [[4, 7], down], "1"))).toBe("a rope over a peg");
  });

  it("counts the ropes that run through one spot", () => {
    const hook = [
      [0, 2, { x: 1, y: 1.2 }],
      [12, 14, { x: 1, y: 0.8 }],
    ] as const;
    expect(bunched(ropeBoard(4, 4, hook, "10"))).toBe(0);
    expect(bunched(ropeBoard(4, 4, [...hook, [4, 7]], "101010"))).toBeGreaterThan(0);
  });
});
