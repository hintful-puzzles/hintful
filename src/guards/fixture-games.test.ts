/*
 * The fixtures are run as games by the guards over born games
 * (`testing/fixture-games.ts`); this holds that population to what it says.
 */
import { describe, expect, it } from "vitest";
import { RetryLimitExceeded } from "../engine/contract/retry-limit.ts";
import { Midend } from "../engine/midend/midend.ts";
import { randomNew } from "../engine/random/index.ts";
import {
  FIXTURE_GAMES,
  fixtureGame,
  gameOf,
  NO_HINT,
  UNDEALABLE,
} from "../engine/testing/fixture-games.ts";

describe("the fixtures that are games", () => {
  it("are a real population, of both boards", () => {
    // A floor, not a count: it fails where the glob or the filter goes blind.
    expect(FIXTURE_GAMES.length).toBeGreaterThan(50);
  });

  // Some of a fixture's boards may be given by their clues, so the hint need
  // only fail on one; the seeds are fixed, so a run never turns on chance.
  it.each(Object.keys(NO_HINT))("%s: still cannot be hinted to the end", (id) => {
    const game = gameOf(id);
    const params = game.defaultParams();
    const stuck = Array.from({ length: 20 }, (_, seed) => {
      const midend = new Midend(game);
      const { desc } = game.newDesc(params, randomNew(`${id} ${seed}`));
      expect(
        midend.newGameFromId(`${game.encodeParams(params, false)}:${desc}`),
      ).toBeNull();
      try {
        // Far more steps than a fixture's board takes.
        for (let step = 0; step < 500; step++) midend.executeHint();
      } catch (e) {
        if (String(e).includes("ran out of deduction")) return true;
        throw e;
      }
      return false;
    });
    expect(stuck).toContain(true);
  });

  it.each(Object.keys(UNDEALABLE))("%s: still deals no board", (id) => {
    const game = fixtureGame(id);
    expect(() => game.newDesc(game.defaultParams(), randomNew(id))).toThrow(
      RetryLimitExceeded,
    );
  });
});
