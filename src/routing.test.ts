// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import oldIds from "./guards/__fixtures__/old-ids.json" with { type: "json" };
import { addressOf, gameAt, puzzleIds } from "./puzzle/main/catalog.ts";
import { parsePuzzleUrl, puzzlePageUrl } from "./routing.ts";

/** The site's own help pages, which a game's help page sits beside. */
const helpPages = Object.keys(import.meta.glob("../help/*.md"))
  .map((file) => file.replace(/^.*\/|\.md$/g, ""))
  .filter((name) => name !== "index");

describe("the link to a game", () => {
  const ids = Object.entries(
    oldIds as Record<string, Record<string, string[]>>,
  ).flatMap(([puzzleId, byParams]) =>
    Object.entries(byParams).flatMap(([params, descs]) =>
      descs.map((desc) => ({ puzzleId, puzzleGameId: `${params}:${desc}` })),
    ),
  );

  it("is read back as the game it was made for, for every kind of ID", () => {
    expect(ids.length).toBeGreaterThanOrEqual(700);
    for (const { puzzleId, puzzleGameId } of [
      ...ids,
      { puzzleId: "pegs", puzzleGameId: "a%b&c=d+e#f g_" },
    ])
      expect(parsePuzzleUrl(puzzlePageUrl({ puzzleId, puzzleGameId }))).toMatchObject({
        puzzleId,
        puzzleGameId,
      });
  });

  it("writes the separators plainly, and never ends in punctuation", () => {
    expect(
      puzzlePageUrl({ puzzleId: "samegame", puzzleGameId: "3x1c3s2:1,2,3" }).search,
    ).toBe("?id=3x1c3s2:1,2,3");
    for (const id of ids) expect(puzzlePageUrl(id).href).toMatch(/[A-Za-z0-9]$/);
  });

  it("is at the game's name, and one at its id opens the same game", () => {
    for (const puzzleId of puzzleIds) {
      const { pathname } = puzzlePageUrl({ puzzleId });
      expect(pathname).toBe(`/${addressOf(puzzleId)}`);
      for (const path of [pathname, `/${puzzleId}`])
        expect(parsePuzzleUrl(`${path}?id=3x3:a_1`)).toMatchObject({
          puzzleId,
          puzzleGameId: "3x3:a_1",
        });
    }
    expect(parsePuzzleUrl("/no-such-game")).toBeNull();
  });

  it("is one no other game or page has", () => {
    const pages = ["", "index", "404", "unsupported", "help", ...helpPages];
    const taken = [...puzzleIds.map(addressOf), ...pages];
    expect(new Set(taken).size).toBe(taken.length);
    // An id opens its own game, so it may be no other game's address.
    for (const id of puzzleIds) expect(gameAt(addressOf(id))).toBe(id);
  });

  it("still reads a link that escapes them", () => {
    expect(parsePuzzleUrl("/samegame?id=3x1c3s2%3A1%2C2%2C3")?.puzzleGameId).toBe(
      "3x1c3s2:1,2,3",
    );
  });

  it("carries what is played on a board, and ends in a letter or a digit", () => {
    const at = { puzzleId: "solo", puzzleGameId: "3x3:a_1", position: "q1Yq-_" };
    const url = puzzlePageUrl(at);
    expect(url.search).toBe("?id=3x3:a_1&at=q1Yq-%5F");
    expect(parsePuzzleUrl(url)).toMatchObject(at);
  });
});
