/*
 * A board nobody can finish does not load, in a game with no mistake check.
 *
 * A game with a mistake check is asked for its one answer whenever a board
 * loads, and a board with none is refused there. One without has many ways to
 * finish or no notion of a wrong move, so it was never asked, and Flip opened
 * a board no presses light. Such a game says what it can prove through
 * `mistakes.noSolution`, and joins the first half of this by having it. Every other
 * one is in the second half, with a board that has no solution and loads all
 * the same: the list of what is still let through, kept by a test.
 */
import { describe, expect, it } from "vitest";
import { loadVerdict, validateDesc } from "../engine/contract/desc-error.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import {
  type AnyGame,
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
  workingRowExemption,
} from "../engine/testing/enrollment.ts";
import { parseGameCases } from "../engine/testing/game-cases.ts";
import { expectLedger } from "../engine/testing/ledger.ts";

const UNCHECKED = REGISTERED_GAMES.filter(
  ([, game]) => game.mistakes?.find === undefined,
);
const PROVING = UNCHECKED.filter(([, game]) => game.mistakes?.noSolution !== undefined);

/** Whether the game's cases hold a game ID refused for having no solution;
 * `born-game-cases.test.ts` is what loads it. */
function casesRefuseOne(id: string): boolean {
  const born = BORN_GAMES.find((b) => b.id === id);
  if (!born?.cases) return false;
  return parseGameCases(born.cases.text, born.cases.path).ids.some(
    ({ refused }) =>
      refused !== null &&
      "constant" in refused &&
      refused.constant === "DESC_NO_SOLUTION",
  );
}

/**
 * A game ID with no solution that loads, because its game has no cheap proof
 * that it has none: the guard's tolerance of a known shortfall. An entry leaves
 * when its game gains `mistakes.noSolution`, and the first test is what says so.
 */
const LET_THROUGH: Record<string, string> = {
  // A block moved one square, by an edit to a dealt board. No cheap proof is
  // known: nothing a slide keeps tells a board that can be finished from one
  // that cannot, so the one proof is the search of every position, which load
  // cannot pay.
  slide: "6x7m25:w7md1ad1w2d5d1ad2w2a2d1aw2ad5d1efewa3efew6,4,4,23",
};

/** Games no board of which lacks a solution, each with why. A code-breaking
 * game is one, read off its working row ({@link ALWAYS_GUESSABLE}). */
const ALWAYS_SOLVABLE: Record<string, string> = {
  flood: "a square beside the region is of another color, and a fill of it joins it",
  // Not proved: a pair may be wound any number of times, so the search's
  // positions are unbounded and it can never prove a board lost, and no
  // argument is known that every board clears. Measured 2026-12-21.
  knots:
    "every end may go to any empty hole and only a hook holds; the search cleared all 80 positions 40 random moves past a deal",
};

const ALWAYS_GUESSABLE = workingRowExemption(
  UNCHECKED.map(([id]) => id),
  "the desc is the hidden answer, and guessing it wins",
);

/** What loading says of `gameId`, which the game must read as an unfinished
 * board: a refusal for its shape, or for being solved, would prove nothing. */
function loading(game: AnyGame, gameId: string) {
  const sep = gameId.indexOf(":");
  const params = game.decodeParams(gameId.slice(0, sep));
  const desc = gameId.slice(sep + 1);
  expect(validateDesc(game, params, desc), `${game.id} reads ${gameId}`).toBeNull();
  const state = game.newState(params, desc);
  expect(game.status(state), `${game.id}: ${gameId} is unfinished`).toBe("ongoing");
  return loadVerdict(game, params, desc);
}

describe("a board with no solution, in a game with no mistake check", () => {
  it("has one pinned for every such game, refused exactly where the game proves it", () => {
    expect(REGISTERED_GAME_COUNT).toBeGreaterThanOrEqual(57);
    expect(UNCHECKED.length).toBeGreaterThanOrEqual(11);
    expect(
      PROVING.map(([id]) => id).filter((id) => !casesRefuseOne(id)),
      "these prove a board has no solution, and no `ids` case of theirs shows it: " +
        'add `{id: "<params>:<desc>", refused: DESC_NO_SOLUTION}` to <game>.cases.yaml',
    ).toEqual([]);
    const unproving = UNCHECKED.filter(
      ([, game]) => game.mistakes?.noSolution === undefined,
    );
    expectLedger(
      unproving.map(([id]) => id),
      { ...LET_THROUGH, ...ALWAYS_SOLVABLE },
      {
        table: "LET_THROUGH or ALWAYS_SOLVABLE",
        file: "src/guards/no-solution-load.test.ts",
        found: "games with neither a mistake check nor `mistakes.noSolution`",
        add:
          "implement `mistakes.noSolution`, add a game ID with no solution that loads " +
          "to LET_THROUGH, or add it to ALWAYS_SOLVABLE with why no board of it " +
          "lacks a solution",
      },
      [ALWAYS_GUESSABLE],
    );
  });

  it("loads where the game has no proof", () => {
    const unproving = UNCHECKED.filter(
      ([id, game]) =>
        game.mistakes?.noSolution === undefined &&
        !(id in ALWAYS_SOLVABLE) &&
        !ALWAYS_GUESSABLE.ids.includes(id),
    );
    expect(unproving.map(([id]) => id)).toEqual(Object.keys(LET_THROUGH).sort());
    for (const [id, game] of unproving) {
      expect(loading(game, LET_THROUGH[id] as string), id).toBeNull();
    }
  });
});
