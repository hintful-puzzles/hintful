/**
 * Every game has a move target on the board it opens with, and none is more
 * moves than the game's own way takes, counted as the status bar counts them:
 * one counted in another unit (Sokoban's walks and pushes) would be. One it
 * calls proved is as many exactly.
 */

import { describe, expect, it } from "vitest";
import { targetOf } from "../engine/midend/hint-target.ts";
import { randomNew } from "../engine/random/index.ts";
import { type AnyGame, REGISTERED_GAMES } from "../engine/testing/enrollment.ts";

const BOARDS = 3;

/** The moves counted when Solve's line, where Solve makes one, has finished
 * the board, or `null`. */
function solved(game: AnyGame, start: unknown, aux?: string): number | null {
  const found = game.solve(start, start, aux);
  if (!found.ok || !Object.hasOwn(found.move as object, "line")) return null;
  const end = game.executeMove(start, found.move);
  expect(game.status(end)).toBe("solved");
  return game.moveTarget?.count(end) ?? null;
}

describe("a game's move target", () => {
  /** What each kind of target was met by, over every game. */
  const met = { proved: 0, line: 0, hint: 0 };

  it.each(REGISTERED_GAMES)("%s: is no more than its own line takes", (_, game) => {
    const p = game.menu?.boards[0] ?? game.defaultParams();
    for (let n = 0; n < BOARDS; n++) {
      const { desc, aux } = game.newDesc(p, randomNew(`target ${n}`));
      const s = game.newState(p, desc);
      expect(game.moveTarget?.count(s) ?? 0).toBe(0);
      const target = targetOf(game, { state: s, made: 0, aux });
      if (target === null) throw new Error(`no target: ${desc}`);
      expect(target.moves).toBeGreaterThan(0);
      const line = solved(game, s, aux);
      const own = game.moveTarget?.of(s, aux) ?? null;
      if (own !== null && line !== null) expect(line).toBe(own.moves);
      if (own !== null) expect(own.moves).toBeGreaterThanOrEqual(target.moves);
      met[target.proved ? "proved" : own === null ? "hint" : "line"]++;
    }
  });

  it("was met by boards of each kind", () => {
    for (const boards of Object.values(met)) expect(boards).toBeGreaterThan(BOARDS * 2);
  });
});
