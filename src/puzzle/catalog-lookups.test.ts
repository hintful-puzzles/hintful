/**
 * A group of games under one card (`catalog-lookups.ts`), on a catalog of its
 * own, so that what the collection happens to group does not decide it.
 */

import { describe, expect, it } from "vitest";
import type { Catalog, PuzzleData } from "../engine/contract/catalog.ts";
import { CatalogLookups } from "./catalog-lookups.ts";

const card = (name: string, more: Partial<PuzzleData> = {}): PuzzleData => ({
  name,
  description: `${name} puzzle`,
  objective: "Play.",
  collection: "original",
  added: "2026-01-01",
  family: "lines",
  ...more,
});

const plain = { name: "Plain", rule: "As it is." };
const bent = { name: "Bent", rule: "It bends." };
const catalog: Catalog = {
  alone: card("Alone", { rulesets: [plain, bent], similar: "Solitaire" }),
  bends: {
    aliases: ["Crook"],
    collection: "own",
    similar: "Curves",
    ruleset: { of: "straight", ...bent },
  },
  straight: card("Straight", { aliases: ["Rod"], ruleset: plain, similar: "Lines" }),
};
const ask = new CatalogLookups(catalog);

it("lists the card added last first, and those of one day by name", () => {
  const days = new CatalogLookups({
    a: card("Old", { added: "2025-12-31" }),
    b: card("Zinc", { added: "2026-02-01" }),
    c: card("Amber", { added: "2026-02-01" }),
    d: card("Middle", { added: "2026-01-31" }),
  });
  expect(days.newestCardIds).toEqual(["c", "b", "d", "a"]);
});

describe("a game listed as a ruleset of another", () => {
  it("is a puzzle of its own, under the other's card", () => {
    expect(ask.puzzleIds).toEqual(["alone", "bends", "straight"]);
    expect(ask.cardIds).toEqual(["alone", "straight"]);
    expect(ask.puzzlesInFamily("lines")).toEqual(["alone", "straight"]);
    expect(ask.isPuzzle("bends")).toBe(true);
    expect(ask.cardOf("bends")).toBe("straight");
    expect(ask.cardData("bends")).toBe(catalog["straight"]);
    expect(ask.collectionOf("bends")).toBe("own");
  });

  it("has one name with it, and a title of its own", () => {
    expect(ask.nameOf("bends")).toBe("Straight");
    expect(ask.titleOf("bends")).toBe("Straight: Bent");
    expect(ask.titleOf("straight")).toBe("Straight: Plain");
    expect(ask.otherNames("bends")).toEqual(["Rod", "Crook", "Plain", "Bent"]);
    expect(ask.similarTo("straight")).toBe("Lines, Curves");
  });

  it("is offered with it in one order, the card's own first", () => {
    const rulesets = [
      { puzzleId: "straight", ...plain },
      { puzzleId: "bends", ...bent },
    ];
    expect(ask.rulesetsOf("bends")).toEqual(rulesets);
    expect(ask.rulesetsOf("straight")).toEqual(rulesets);
  });

  it("is offered after the rulesets the other states itself", () => {
    const { rulesetsOf, rulesetOf, titleOf } = new CatalogLookups({
      ...catalog,
      bends: { collection: "own", ruleset: { of: "alone", name: "Third", rule: "3." } },
    });
    expect(rulesetsOf("bends").map((r) => [r.puzzleId, r.name])).toEqual([
      ["alone", "Plain"],
      ["alone", "Bent"],
      ["bends", "Third"],
    ]);
    // Its boards say which of its own they are.
    expect(rulesetOf("alone")).toBeNull();
    expect(titleOf("alone")).toBe("Alone");
  });
});

describe("a game nothing is listed under", () => {
  it("has no group to show, whatever rulesets it states", () => {
    expect(ask.rulesetsOf("alone")).toEqual([]);
    expect(ask.groupOf("alone")).toEqual(["alone"]);
    expect(ask.titleOf("alone")).toBe("Alone");
  });
});

it("answers for an id it does not know, as a save may have", () => {
  expect(ask.isPuzzle("gone")).toBe(false);
  expect(ask.isPuzzle("toString")).toBe(false);
  expect(ask.cardData("gone")).toBeNull();
  expect(ask.titleOf("gone")).toBe("gone");
  expect(ask.rulesetsOf("gone")).toEqual([]);
});
