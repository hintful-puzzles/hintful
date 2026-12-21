/** The deal of a board of hooked ropes: what it keeps, and that a seed
 * deals one board. */

import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../random/index.ts";
import { freeRopes, moveEnd, tauten } from "./hooked-ropes.ts";
import {
  DEALT_TURNS,
  type HookedDeal,
  hookedStart,
  straightRopes,
} from "./hooked-ropes-deal.ts";
import { clearing, endMoves, isTakeOut, ShapeMemo } from "./hooked-ropes-search.ts";
import {
  caughtOnTwoAtOnce,
  mostCrossingsAtOneSpot,
  ropeOverPeg,
} from "./hooked-ropes-twist.ts";

const DEAL: HookedDeal = { w: 4, h: 4, ropes: 3, moves: 8, line: [2, 4], budget: 500 };

describe("straightRopes", () => {
  it("lays no rope over a socket another rope's end is in", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { sockets, ropes } = straightRopes(DEAL, randomNew(`straight ${seed}`));
      const ends = ropes.flatMap((r) => r?.ends ?? []);
      expect(new Set(ends).size).toBe(2 * DEAL.ropes);
      for (const r of ropes) {
        if (r === null) throw new Error("a rope dealt off");
        const [p, q] = r.ends.map((s) => sockets[s]);
        for (const s of ends) {
          if (r.ends.includes(s)) continue;
          const c = sockets[s];
          const cross = (q.x - p.x) * (c.y - p.y) - (q.y - p.y) * (c.x - p.x);
          const inside =
            Math.min(p.x, q.x) <= c.x &&
            c.x <= Math.max(p.x, q.x) &&
            Math.min(p.y, q.y) <= c.y &&
            c.y <= Math.max(p.y, q.y);
          expect(cross !== 0 || !inside).toBe(true);
        }
      }
    }
  });
});

describe("hookedStart", () => {
  it("deals a board with no rope free, none caught on two at one point, no pair wound more than once, no crossings piled up and no rope over a peg, that the search clears in range", () => {
    for (let seed = 0; seed < 40; seed++) {
      const board = hookedStart(DEAL, randomNew(`deal ${seed}`));
      const memo = new ShapeMemo();
      expect(freeRopes(board, memo.taut)).toEqual([]);
      expect(ropeOverPeg(board, memo.taut(board))).toBe(false);
      expect(caughtOnTwoAtOnce(board, memo.taut(board))).toBe(false);
      for (const rope of board.ropes) {
        const turns = new Map<number, number>();
        for (const h of rope?.hooks ?? [])
          turns.set(h.rope, (turns.get(h.rope) ?? 0) + 1);
        for (const n of turns.values()) expect(n).toBeLessThanOrEqual(DEALT_TURNS);
      }
      expect(mostCrossingsAtOneSpot(board, memo.taut(board))).toBeLessThanOrEqual(2);
      const out = clearing(board, DEAL.budget, memo);
      if (out.kind !== "found") throw new Error(out.kind);
      const ends = out.line.filter((m) => !isTakeOut(m)).length;
      expect(ends).toBeGreaterThanOrEqual(DEAL.line[0]);
      expect(ends).toBeLessThanOrEqual(DEAL.line[1]);
    }
  });

  it("rejects what play comes to: a rope caught on two ropes at one point", () => {
    // Its two twists are drawn apart along its legs, so it folds back between
    // them, a cluster a start should not open with.
    const rng = randomNew("caught on two");
    let caught = 0;
    for (let g = 0; g < 10 && caught === 0; g++) {
      let board = hookedStart({ ...DEAL, w: 5, h: 6, ropes: 5 }, rng);
      for (let k = 0; k < 20; k++) {
        if (caughtOnTwoAtOnce(board, tauten(board))) caught++;
        const moves = endMoves(board);
        const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
        if (typeof after !== "string") board = after;
      }
    }
    expect(caught).toBeGreaterThan(0);
  });

  it("deals one board for one seed", () => {
    expect(hookedStart(DEAL, randomNew("same"))).toEqual(
      hookedStart(DEAL, randomNew("same")),
    );
  });
});
