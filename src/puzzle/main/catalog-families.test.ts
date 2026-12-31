/**
 * **The families are a navigation a player learns, and a population the
 * maintenance work names** — so both halves are held here: the shape of the
 * taxonomy, and, wherever the code can vouch for a family, the tag against the
 * code.
 */
import { describe, expect, it } from "vitest";
import { BORN_GAMES } from "../../engine/testing/born-games.ts";
import {
  gamesImporting,
  gamesUsing,
  SCANNED_SOURCE_FILES,
} from "../../engine/testing/enrollment.ts";
import { cardIds, puzzleFamilies, puzzlesInFamily } from "./catalog.ts";
import { familiesOffered, searchResults } from "./catalog-search.ts";

describe("the family taxonomy", () => {
  it("puts every card in exactly one family, with no family of fewer than two", () => {
    // Vacuity: a family list or catalog that came back empty would make every
    // assertion below hold over nothing.
    expect(puzzleFamilies.length).toBeGreaterThan(5);
    expect(cardIds.length).toBeGreaterThan(50);

    const placed = puzzleFamilies.flatMap(({ id }) => puzzlesInFamily(id));
    expect([...placed].sort()).toEqual([...cardIds].sort());

    // A chip that shows one game is a link, not a family; one that shows none
    // is a dead control.
    const small = puzzleFamilies
      .map(({ id }) => ({ id, size: puzzlesInFamily(id).length }))
      .filter(({ size }) => size < 2);
    expect(small).toEqual([]);
  });

  it("finds a family's puzzles by its label, and by what they were called before", () => {
    const marking = puzzlesInFamily("marking");
    for (const words of ["marking squares", "shading", "placing objects"])
      expect(searchResults(cardIds, words)).toEqual(
        expect.arrayContaining([...marking]),
      );
  });

  it("gives every family a distinct label", () => {
    const labels = puzzleFamilies.map(({ label }) => label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe("the chips beside a search", () => {
  const pressed = puzzleFamilies[0].id;

  it("offers every family until something is typed", () => {
    expect(familiesOffered("", null)).toEqual(puzzleFamilies);
    expect(familiesOffered("  ", pressed)).toEqual(puzzleFamilies);
  });

  it("offers only the pressed family once something is typed", () => {
    expect(familiesOffered("solo", null)).toEqual([]);
    expect(familiesOffered("solo", pressed).map(({ id }) => id)).toEqual([pressed]);
  });
});

describe("a family the code can vouch for agrees with the code", () => {
  /*
   * Latin squares, bounded from both sides by what a game's own code imports:
   *
   * - **below**: every game narrating with the shared Latin hint vocabulary
   *   (`engine/fill/candidates/latin-hint`, or the Latin sentences `engine/fill/candidates/hint-text.ts`
   *   shares) is a Latin square — its hints speak of rows and columns holding
   *   each symbol once;
   * - **above**: every game tagged Latin squares uses the shared Latin engine
   *   (`engine/solve/latin`, `engine/fill/candidates/latin-hint` or those sentences) — a Latin square
   *   that built its own solver from nothing would be a family member the
   *   shared work could not reach, and that is worth hearing about.
   *
   * A type-only import is not a use: Solo has no runtime tie to the Latin
   * hint helpers, only to the engine.
   *
   * The two bounds are not equal and need not be: Ascent, Singles and Tents
   * borrow a Latin helper without being Latin squares.
   */
  const latin = puzzlesInFamily("latin");
  const sentence = (name: string) => ({
    module: "src/engine/fill/candidates/hint-text.ts",
    name,
  });
  /** The games importing the Latin hint helpers, or calling one of `sentences`. */
  const speaking = (ids: readonly string[], sentences: string[]): string[] => {
    const importing = gamesImporting(
      ids,
      (m) => m === "src/engine/fill/candidates/latin-hint.ts",
    );
    const saying = gamesUsing(ids, sentences.map(sentence), "call");
    return ids.filter((id) => importing.includes(id) || saying.includes(id));
  };

  it("scans the games' sources at all", () => {
    expect(SCANNED_SOURCE_FILES).toBeGreaterThan(100);
    expect(latin.length).toBeGreaterThan(1);
  });

  it("tags every game that speaks the Latin hint vocabulary as Latin squares", () => {
    // The single-placement sentence (`narrateLatinReason`) is borrowed by games
    // that are not Latin squares, as the helpers are; the arms that state a
    // Latin rule are the strikes'.
    // A game's code is the fill board's, which reaches every sentence; it
    // speaks the Latin ones by the Latin library's rungs its description
    // uses, and the rest of the walk is worded by the description.
    const techniques = (d: Readonly<Record<string, unknown>>) =>
      (d["techniques"] as readonly { readonly use?: string }[] | undefined) ?? [];
    const speakers = BORN_GAMES.filter((b) =>
      techniques(b.description).some((t) => t.use?.startsWith("latin.")),
    ).map((b) => b.id);
    // A known positive, so a scan that stopped seeing imports cannot pass.
    expect(speakers).toContain("keen");
    expect(speakers.filter((id) => !latin.includes(id))).toEqual([]);
  });

  it("finds the shared Latin engine in every game tagged Latin squares", () => {
    // The Latin engine: its modules, and its compiled ladder.
    const LATIN_ENGINE = new Set([
      "src/engine/solve/latin.ts",
      "src/engine/fill/candidates/latin-hint.ts",
      "src/engine/fill/candidates/latin-notes.ts",
      "src/generated/engine/solve/latin.compiled.ts",
    ]);
    const engine = gamesImporting([...latin], (m) => LATIN_ENGINE.has(m));
    const silent = latin.filter((id) => !engine.includes(id));
    const speakers = speaking(silent, ["narrateLatinReason", "latinPremise"]);
    expect(silent.filter((id) => !speakers.includes(id))).toEqual([]);
  });
});
