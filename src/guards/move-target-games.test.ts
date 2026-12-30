/**
 * Every game has a move target on the board it opens with, and none is more
 * moves than the game's own way takes, counted as the status bar counts them:
 * one counted in another unit (Sokoban's walks and pushes) would be. One it
 * calls proved is as many exactly. A board of an Unreasonable level has none,
 * which is what the level's name says.
 */

import { describe, expect, it } from "vitest";
import {
  difficultyTiers,
  offersSearch,
  permitsSearch,
  withTier,
} from "../engine/contract/difficulty.ts";
import { targetOf } from "../engine/midend/hint-target.ts";
import { randomNew } from "../engine/random/index.ts";
import { type AnyGame, REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { leafPresets } from "../engine/testing/presets.ts";
import { itOverWholeSweep } from "../engine/testing/slow.ts";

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

  itOverWholeSweep("was met by boards of each kind", () => {
    for (const boards of Object.values(met)) expect(boards).toBeGreaterThan(BOARDS * 2);
  });
});

/** The boards dealt of each game's Unreasonable level. A level the hint
 * finishes was finished on every board tried (Lamps' own, 6 of 6). */
const SEARCHED = 2;

describe("an Unreasonable level", () => {
  const offering = REGISTERED_GAMES.filter(([, game]) => offersSearch(game));

  // The name says that deduction runs out, so a level whose boards the hint
  // finishes is called by the scale's next name (`TIER_SCALE`).
  it.each(offering)("%s: deals boards its hint cannot finish", (_, game) => {
    const top = (difficultyTiers(game)?.length ?? 0) - 1;
    const p =
      leafPresets(game).find((preset) => permitsSearch(game, preset.params))?.params ??
      withTier(game, game.menu?.boards[0] ?? game.defaultParams(), top);
    expect(permitsSearch(game, p)).toBe(true);
    for (let n = 0; n < SEARCHED; n++) {
      const { desc, aux } = game.newDesc(p, randomNew(`unreasonable ${n}`));
      const s = game.newState(p, desc);
      expect(targetOf(game, { state: s, made: 0, aux }), desc).toBeNull();
    }
  });

  itOverWholeSweep("is offered by some games", () => {
    expect(offering.length).toBeGreaterThanOrEqual(10);
  });
});
