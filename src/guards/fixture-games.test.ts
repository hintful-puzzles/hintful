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

  it.each(Object.keys(NO_HINT))("%s: still cannot be hinted to the end", (id) => {
    const midend = new Midend(gameOf(id));
    expect(midend.newGame()).toBeNull();
    // Far more steps than a fixture's board takes.
    expect(() => {
      for (let step = 0; step < 500; step++) midend.executeHint();
    }).toThrow("ran out of deduction");
  });

  it.each(Object.keys(UNDEALABLE))("%s: still deals no board", (id) => {
    const game = fixtureGame(id);
    expect(() => game.newDesc(game.defaultParams(), randomNew(id))).toThrow(
      RetryLimitExceeded,
    );
  });
});
