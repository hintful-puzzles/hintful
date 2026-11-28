/*
 * Cross-game guarantee: **a dealt board plays out to its solved end**, which
 * is the example a game's first open offers (`example-view.ts`).
 *
 * The hint plays it, so that a game of questions ends with its questions on
 * the board; Solve finishes only a tier that allows search, the one place a
 * hint may run out. A game whose hint stopped short elsewhere would show an
 * example filled in by Solve, with nothing of what a player does on it, and
 * nothing in the app would say so.
 */
import { expect, it } from "vitest";
import { permitsSearch } from "../engine/contract/difficulty.ts";
import { HINT_GAMES } from "../engine/testing/hint-games.ts";
import { walkBoards } from "../engine/testing/hint-walk.ts";

for (const [id, game] of HINT_GAMES) {
  it(`${id}: a dealt board plays out to its solved end`, () => {
    for (const { title, params, midend, observed } of walkBoards(game)) {
      expect(midend.playOut(), title).toBeNull();
      const status = observed.last("game-state-change")?.status;
      if (permitsSearch(game, params))
        expect(["solved", "solved-with-help"], title).toContain(status);
      else expect(status, title).toBe("solved");
      expect(midend.currentAnimationMs(), title).toBe(0);
    }
  });
}
