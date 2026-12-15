/*
 * A game born from its description is tested by its data: its
 * `<game>.cases.yaml`, which the engine reads (`testing/game-cases.ts`) and
 * this runs, case by case, for every born game (`testing/born-games.ts`).
 *
 * `npm run hint-scan -- <a cases file>` runs this file with `GAME_CASES` set
 * to that game, so only its cases are declared and its scan alone runs.
 */
import { describe, expect, it } from "vitest";
import { BORN_GAMES, CASES_FILES } from "../engine/testing/born-games.ts";
import { describeGameCases, parseGameCases } from "../engine/testing/game-cases.ts";
import { FIRST_SHARE, ofThisShare } from "../engine/testing/sweep-share.ts";

const only = (globalThis as { process?: { env?: Record<string, string | undefined> } })
  .process?.env?.["GAME_CASES"];

/** Whether the checks over every game are left to another run. */
const once = only !== undefined || !FIRST_SHARE;

/** Every test file of the tree: listed, never loaded. */
const TEST_FILES = Object.keys(import.meta.glob("../**/*.test.ts"));

/** Those under a game's directory, from the root. */
const GAME_TEST_FILES = TEST_FILES.filter((key) => key.startsWith("../games/")).map(
  (key) => key.replace(/^\.\.\//, "src/"),
);

describe("a born game's cases", () => {
  it.skipIf(once)("reads a real population", () => {
    expect(BORN_GAMES.length).toBeGreaterThanOrEqual(14);
    // Over the whole tree, since no game need have a test file for the glob
    // to be working.
    expect(TEST_FILES.length).toBeGreaterThan(100);
  });

  // Write `<game>.cases.yaml` beside the description (docs/testing.md
  // § "What a new game ships"); a case it cannot state is an engine check
  // missing, written in the engine for any game to name.
  it.skipIf(once)("has a cases file for every born game", () => {
    expect(BORN_GAMES.filter((b) => b.cases === null).map((b) => b.id)).toEqual([]);
  });

  it.skipIf(once)("holds a born game to no test file of its own", () => {
    const dirs = BORN_GAMES.map((b) => b.source.replace(/[^/]+$/, ""));
    expect(GAME_TEST_FILES.filter((p) => dirs.some((d) => p.startsWith(d)))).toEqual(
      [],
    );
  });

  it.skipIf(once)("holds no cases file a born game does not own", () => {
    const owned = new Set(BORN_GAMES.flatMap((b) => (b.cases ? [b.cases.path] : [])));
    expect(CASES_FILES.filter((p) => !owned.has(p))).toEqual([]);
  });
});

// A spread sweep (vitest.config.ts), a share of the games each. A scan's one
// game is walked by one share alone.
const walked =
  only === undefined
    ? ofThisShare(BORN_GAMES)
    : BORN_GAMES.filter((b) => FIRST_SHARE && b.id === only);

for (const born of walked) {
  if (born.cases === null) continue;
  describeGameCases(
    born.game,
    parseGameCases(born.cases.text, born.cases.path),
    born.compiled,
  );
}
