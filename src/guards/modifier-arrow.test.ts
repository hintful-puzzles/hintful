/**
 * **The key decides which way a modified arrow acts**, swept through the real
 * registry and a real `Midend`, so a game is covered the day it is registered.
 *
 * Shift or Ctrl with an arrow is a gesture of the game's own, and what it does
 * differs from game to game. What none may do is answer an arrow and its
 * opposite alike: that is a game reading the direction off something other
 * than the key, and it shows only where the cursor cannot follow the key,
 * which no test pressing from the first column finds.
 */

import { describe, expect, it } from "vitest";
import "../generated/games.ts";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import {
  CURSOR_CAP,
  type ModifierArrows,
  modifierArrows,
} from "../engine/testing/input-probe.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";

describe("the key decides which way a modified arrow acts", () => {
  const answers = new Map<string, ModifierArrows>();
  // A game takes a modified arrow by one changing its board: no list is kept.
  const takers = () => [...answers].filter(([, r]) => r.acted > 0);

  for (const [id, game] of REGISTERED_GAMES)
    it(`${id}: no modified arrow acts as its opposite does`, () => {
      const r = modifierArrows(game, id);
      answers.set(id, r);
      expect(r.positions, "the cursor was walked to the end").toBeLessThan(CURSOR_CAP);
      expect(
        r.alike.slice(0, 3),
        `of ${r.pairs} pairs pressed, ${r.acted} changed a board`,
      ).toEqual([]);
    });

  itOverWholeSweep("finds the games that take a modified arrow", () => {
    const ids = takers().map(([id]) => id);
    // Sixteen is the game this was first seen to convict, so it is the one
    // the sweep must still reach; the count is a floor under the population.
    expect(ids).toContain("sixteen");
    expect(ids.length).toBeGreaterThanOrEqual(10);
  });
});
