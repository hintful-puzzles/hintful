/**
 * Each capability a born game names is tested on a fixture: a description
 * under `src/engine/testing/fixtures/` that names no game, so its tests show
 * another game can adopt it (the `testing` spec's "A capability is tested on
 * a description of its own").
 *
 * What a capability is, is `src/describe/capabilities.ts`.
 *
 * The fixtures name a capability; a test runs it. So each fixture is held to
 * a test file that imports its compiled module for a value.
 */

import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  CAPABILITY_KINDS,
  CAPABILITY_SECTIONS,
  capabilities,
} from "../describe/capabilities.ts";
import { compiledPath } from "../describe/sources.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { expectLedger } from "../engine/testing/ledger.ts";
import { testFilesImporting } from "../engine/testing/test-source.ts";

const fixtureTexts = import.meta.glob<string>(
  "../engine/testing/fixtures/*/*.description.yaml",
  { query: "?raw", import: "default", eager: true },
);
const FIXTURES = Object.entries(fixtureTexts).map(([key, text]) => ({
  source: key.replace(/^(\.\.\/)+/, "src/"),
  description: parse(text, { version: "1.2", schema: "core" }) as Record<
    string,
    unknown
  >,
}));

/** The capabilities each fixture does not cover yet, while a born game names
 * them. Each leaves as a fixture names it. */
const NO_FIXTURE_YET: readonly string[] = [];

describe("the capabilities born games name", () => {
  const named = new Set(BORN_GAMES.flatMap((g) => [...capabilities(g.description)]));
  const covered = new Set(FIXTURES.flatMap((f) => [...capabilities(f.description)]));

  it("reads the born games, the fixtures and the schema", () => {
    // Every section of the schema names keys, and every born game names one
    // of play's; an emptied glob or a moved schema node would pass the rest.
    for (const s of CAPABILITY_SECTIONS)
      expect(s.keys.size, s.path.join(".")).toBeGreaterThan(0);
    expect(BORN_GAMES.length).toBeGreaterThan(0);
    expect(FIXTURES.length).toBeGreaterThan(0);
    expect(named).toContain("play.values");
    // A key two kinds shared would let a fixture of one cover the other.
    for (const { key, kinds } of CAPABILITY_KINDS) {
      expect(new Set(kinds).size, key).toBe(kinds.length);
      for (const kind of kinds) expect(named).toContain(`play.${key}: ${kind}`);
    }
  });

  it("are each named by a fixture, or listed until one is", () => {
    expectLedger(
      [...named].filter((c) => !covered.has(c)),
      Object.fromEntries(NO_FIXTURE_YET.map((c) => [c, true])),
      {
        table: "NO_FIXTURE_YET",
        file: "src/guards/capability-fixtures.test.ts",
        found: "capabilities a born game names and no fixture does",
        add: "name it in a fixture under src/engine/testing/fixtures/ that an engine test runs, or list it in NO_FIXTURE_YET until one does",
        value: null,
      },
    );
  });

  it.each(FIXTURES.map((f) => f.source))("%s is run by a test", (source) => {
    expect(testFilesImporting(compiledPath(source))).not.toEqual([]);
  });
});
