/** What a game asks of its player, read off rules written for it here, and
 * that the collection's own rules are still read. */
import { describe, expect, it } from "vitest";
import { catalogMap } from "../../generated/catalog-map.ts";
import { treesOf } from "../load.ts";
import { LABELS } from "./labels.ts";
import { TRAITS, traits } from "./traits.ts";

const of = (parts: object): string[] => [
  ...traits(
    treesOf<Parameters<typeof traits>[0]>({
      game: "toy",
      answer: { value: { sort: "cell", domain: "range(1, 9)" } },
      ...parts,
    } as never),
  ),
];
const clue = (at: string, means: string) => ({
  clues: { n: { at, value: "range(1, 9)", means } },
});

describe("a game's traits", () => {
  it.each([
    ["rule: sums", clue("line", "sum(c in cells(at) of value(c)) = v")],
    ["rule: no repeats", { shape: ["latin(value, lines)"] }],
    [
      "rule: no repeats",
      { shape: ["forall L in lines: distinct(value(c) over c in cells(L))"] },
    ],
    [
      "rule: neighbors differ",
      { shape: ["forall c in cells, p in adj4(c): value(p) != value(c)"] },
    ],
    [
      "rule: no touching",
      {
        shape: [
          "forall c in cells where value(c) = 1: forall p in adj8(c): value(p) != 1",
        ],
      },
    ],
    ["rule: connected", { shape: ["connected({c in cells where value(c) = 1})"] }],
    [
      "clue: counts around",
      clue("cell", "count(p in adj8(at) where value(p) = 1) = v"),
    ],
    [
      "clue: counts a line",
      clue("line", "count(p in cells(at) where value(p) = 1) = v"),
    ],
  ])("has %s from its rules alone", (trait, rules) => {
    expect(of(rules)).toEqual([trait]);
  });

  it("reads a name as what it is defined as, and a variation's rules", () => {
    const count = clue("cell", "around(at) = v");
    expect(of(count)).toEqual([]);
    const define = { "around(c)": "count(p in adj8(c) where value(p) = 1)" };
    expect(of({ ...count, define })).toEqual(["clue: counts around"]);
    expect(
      of({ variations: { Killer: { add: { shape: ["latin(value, lines)"] } } } }),
    ).toEqual(["rule: no repeats"]);
  });

  it("has none of a sum that only counts", () => {
    expect(of(clue("line", "sum(c in cells(at) of 1) = v"))).toEqual([]);
  });
});

describe("the collection's traits", () => {
  it("each join more than one card on the map", () => {
    const drawn = catalogMap.countries.flatMap((c) => c.shared.map((s) => s.label));
    expect(Object.keys(TRAITS).filter((t) => !drawn.includes(LABELS[t] ?? ""))).toEqual(
      [],
    );
  });
});
