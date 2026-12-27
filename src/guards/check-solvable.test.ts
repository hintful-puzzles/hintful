/**
 * Cross-game guarantee: **Check & save tells the player that a board is solvable
 * wherever anything here can show it**: the answer the marks are compared with, a
 * hint's search that found the finish, or Solve.
 *
 * Every hinting game is checked as dealt and at places along its own hint's
 * line, each solvable by construction. A game that answers "couldn't tell"
 * there has a Solve that does not go on from the player's board.
 */
import { describe, expect, it } from "vitest";
import { Midend } from "../engine/midend/midend.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { gatePresets, HINT_GAMES } from "../engine/testing/hint-games.ts";

/** How many hint steps are played between two checks, and how many checks. */
const [STRIDE, CHECKS] = [3, 3];

describe("a board that can be solved is said to be", () => {
  for (const [id, game] of HINT_GAMES)
    it(`${id}: at the deal and along its hint's line`, () => {
      const [{ params }] = gatePresets(game);
      const { desc } = dealt(game, params, 0);
      const m = new Midend(game);
      expect(m.newGameFromId(`${game.encodeParams(params, true)}:${desc}`)).toBeNull();
      for (let n = 0; n < CHECKS; n++) {
        expect(m.check().kind, `${id}, check ${n}`).toBe("solvable");
        for (let k = 0; k < STRIDE; k++) {
          m.hint();
          m.executeHint();
          m.timer(10);
        }
      }
    });
});
