/*
 * The fixtures are run as games by the guards over born games
 * (`testing/fixture-games.ts`); this holds that population to what it says.
 */
import { describe, expect, it } from "vitest";
import { RetryLimitExceeded } from "../engine/contract/retry-limit.ts";
import { randomNew } from "../engine/random/index.ts";
import {
  FIXTURE_GAMES,
  fixtureGame,
  gameOf,
  NO_INPUT,
  UNDEALABLE,
} from "../engine/testing/fixture-games.ts";

describe("the fixtures that are games", () => {
  it("are a real population, of both boards", () => {
    // A floor, not a count: it fails where the glob or the filter goes blind.
    expect(FIXTURE_GAMES.length).toBeGreaterThan(50);
  });

  it.each(Object.keys(NO_INPUT))("%s: still cannot be played", (id) => {
    expect(() => gameOf(id)).toThrow("has no buttons");
  });

  it.each(Object.keys(UNDEALABLE))("%s: still deals no board", (id) => {
    const game = fixtureGame(id);
    expect(() => game.newDesc(game.defaultParams(), randomNew(id))).toThrow(
      RetryLimitExceeded,
    );
  });
});
