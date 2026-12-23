/** Which hooks of a board of ropes are blocked, and the legs that block them. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { ropeBoard } from "../testing/ropes.ts";
import { hookedOn, moveEnd } from "./hooked-ropes.ts";
import { blockedHooks, hooksIn, pinnedLegs } from "./hooked-ropes-blocked.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { endMoves } from "./hooked-ropes-search.ts";

/** Two V's caught in each other in the open. */
const OPEN = ropeBoard(
  4,
  4,
  [
    [0, 3, { x: 1.5, y: 1.75 }],
    [12, 15, { x: 1.5, y: 1.3 }],
  ],
  "10",
);

describe("a blocked hook", () => {
  it("is none that one move lets go", () => {
    const hooks = hooksIn(OPEN);
    expect(hooks).toEqual([[0, 1]]);
    expect(blockedHooks(OPEN, hooks)).toBe(0);
    expect(pinnedLegs(OPEN, hooks)).toBe(0);
  });

  it("is what every move leaves, or swaps for another", () => {
    // Told again by playing every move in full, which the count does not.
    let blocked = 0;
    for (let seed = 0; seed < 5; seed++) {
      const board = hookedStart({ w: 4, h: 4, ropes: 4 }, randomNew(`blocked ${seed}`));
      const hooks = hooksIn(board).map(String);
      const open = new Set<string>();
      for (const move of endMoves(board)) {
        const after = moveEnd(board, move);
        if (typeof after === "string") continue;
        const now = hooksIn(after).map(String);
        if (now.every((h) => hooks.includes(h)))
          for (const h of hooks) if (!now.includes(h)) open.add(h);
      }
      const count = blockedHooks(board, hooksIn(board));
      // A move of a third rope may let a hook go, by its easing or its peg.
      expect(hooks.length - open.size).toBeLessThanOrEqual(count);
      blocked += count;
      expect(blockedHooks(board, hooksIn(board), hooks.length + 1)).toBe(0);
      expect(hookedOn(board).some((on) => on.size > 1)).toBe(true);
    }
    expect(blocked).toBeGreaterThanOrEqual(5);
  });
});
