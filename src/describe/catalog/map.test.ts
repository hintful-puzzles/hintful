/**
 * The home screen's map as it is laid out, on cards of its own, and the words
 * the collection's needs.
 */
import { describe, expect, it } from "vitest";
import { puzzleFamilies } from "../../engine/contract/catalog.ts";
import { BORN_GAMES } from "../../engine/testing/born-games.ts";
import { catalog } from "../../generated/catalog.ts";
import { catalogMap } from "../../generated/catalog-map.ts";
import { capabilities } from "../capabilities.ts";
import { CompileError } from "../errors.ts";
import { treesOf } from "../load.ts";
import { familyOf } from "./family.ts";
import { LABELS, UNLABELED } from "./labels.ts";
import { layMap, type MappedCard, unspoken } from "./map.ts";
import { areaOf, divide } from "./power-diagram.ts";

const [LABELED] = Object.keys(LABELS);

const card = (id: string, family: MappedCard["family"], ...has: string[]) => ({
  id,
  family,
  capabilities: new Set(has),
});

describe("an area divided", () => {
  it("gives each cell its share, and leaves none of the area over", () => {
    const area = [
      { x: 0, y: 0 },
      { x: 300, y: 0 },
      { x: 300, y: 200 },
      { x: 0, y: 200 },
    ];
    const starts = [
      { x: 50, y: 50 },
      { x: 250, y: 60 },
      { x: 150, y: 150 },
    ];
    const areas = divide(area, [1, 2, 3], starts, null).map(areaOf);
    expect(areas.reduce((a, b) => a + b)).toBeCloseTo(60_000, 3);
    for (const [i, share] of [1, 2, 3].entries())
      expect(areas[i] / 10_000).toBeCloseTo(share, 1);
  });
});

describe("the map", () => {
  const cards = [
    card("a", "latin", LABELED),
    card("b", "latin"),
    card("c", "lines", LABELED),
    card("d", "latin", LABELED),
  ];

  it("has a country for each family with a card, and each card in its own", () => {
    const { countries } = layMap(cards);
    expect(countries.map((c) => [c.family, c.cards.map(({ id }) => id)])).toEqual([
      ["latin", ["a", "b", "d"]],
      ["lines", ["c"]],
    ]);
  });

  it("puts what cards share where most of them are, and names all of them", () => {
    const shared = layMap(cards).countries.map((c) => c.shared.map((s) => s.users));
    expect(shared).toEqual([[["a", "c", "d"]], []]);
  });

  it("puts a card on the side of what it shares across a border", () => {
    const others = ["d", "e", "f", "g", "h", "i"].map((id) => card(id, "latin"));
    for (const id of ["c", "p", "q", "r"]) {
      const { countries } = layMap([
        card("a", "numbers", LABELED),
        card("b", "numbers", LABELED),
        card(id, "latin", LABELED),
        ...others,
      ]);
      // The first laid out, before the country it is drawn toward.
      const [latin, numbers] = countries;
      const [there] = numbers.shared;
      const far = (s: { x: number; y: number }) =>
        Math.hypot(s.x - there.x, s.y - there.y);
      const nearest = [...latin.cards].sort((a, b) => far(a) - far(b))[0];
      expect(nearest.id).toBe(id);
    }
  });

  it("draws nothing only one card has", () => {
    const alone = layMap([card("a", "latin", LABELED), card("b", "latin")]);
    expect(alone.countries[0].shared).toEqual([]);
  });

  it("names what a second card has just come to share, and has no word for", () => {
    const [left] = UNLABELED;
    const both = ["new", LABELED, left];
    expect(unspoken([card("a", "latin", ...both, "own")])).toEqual([]);
    expect(
      unspoken([card("a", "latin", ...both, "own"), card("b", "lines", ...both)]),
    ).toEqual(["new"]);
  });
});

describe("the collection's map", () => {
  it("has every card once", () => {
    const drawn = catalogMap.countries.flatMap((c) => c.cards.map(({ id }) => id));
    const cards = Object.keys(catalog).filter((id) => "family" in catalog[id]);
    expect(cards.length).toBeGreaterThan(50);
    expect(drawn.sort()).toEqual(cards.sort());
    expect(catalogMap.countries.map((c) => c.family)).toEqual(
      puzzleFamilies.map(({ id }) => id),
    );
  });

  it("has a word for whatever its games share, or says it leaves it out", () => {
    const cards = BORN_GAMES.map(({ id, description }) =>
      card(id, "latin", ...capabilities({ ...description })),
    );
    // A label taken away is missed, so the scan sees the games' capabilities.
    expect(
      cards.filter((c) => c.capabilities.has("play.lines")).length,
    ).toBeGreaterThan(1);
    const ofCards = cards.filter(({ id }) => "family" in catalog[id]);
    expect(unspoken(ofCards)).toEqual([]);
  });

  it("labels nothing it also leaves out", () => {
    expect(Object.keys(LABELS).filter((c) => UNLABELED.has(c))).toEqual([]);
  });
});

describe("a game's family", () => {
  const file = (produces: string, kind: string) =>
    treesOf<Parameters<typeof familyOf>[0]>({
      game: "toy",
      produces,
      freedom: { kind },
    } as never);

  it.each([
    ["latin", "fill", "latin"],
    ["links", "fill", "lines"],
    ["shading", "query", "hidden"],
    ["position", "transition", "moves"],
    ["position", "permute", "order"],
    ["tiles in order", "transition", "order"],
  ])("of %s by %s is %s", (produces, kind, family) => {
    expect(familyOf(file(produces, kind))).toBe(family);
  });

  it("is refused for an answer no family is of", () => {
    expect(() => familyOf(file("sculpture", "fill"))).toThrow(CompileError);
  });
});
