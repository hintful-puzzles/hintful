import { cells, range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { peer } from "../../../../language/kinds.ts";
import { plural, ring, say } from "../../../../language/say.ts";
import { all, call, from, name, type SetOf, told } from "../../../../language/term.ts";

const w = parameter({ min: 4, max: 4 });
const allCells = name<SetOf<"cell">>("cells");
const dealt = name<never>("dealt");
const valueName = name<never>("value");
const units = name<SetOf<"line">>("units");
const areaName = name<SetOf<"region area">>("area");

export default game({
  game: "boxing",
  produces: "latin",
  sizes: { w },
  space: {
    grid: { w, h: w },
    regions: { box: call<never>("blocks", 2, 2), area: dealt },
    units: ["box", "rows", "cols"],
  },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [
    call<"bool">("latin", valueName, units),
    areaName.every((r) => cells(r).distinct((c) => call<"num">("value", c))),
  ],
  variations: { X: { add: { space: { diagonals: true, units: ["diagonals"] } } } },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    boards: ["4x4"],
    variants: [{ board: "4x4", with: ["X"], tier: "Easy" }],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the row, column, block, diagonal or area the step is about.",
    },
  },
  deal: {
    areas: "the partition, connected areas of four squares",
    answer: "searched under the areas",
    given: "every square's number, then each hidden while the board still finishes",
    tier: "one of the tiers",
    divide: { partition: "area", sizes: [[4]] },
    sample: { search: true },
    hide: "given",
  },
  settings: {
    X: {
      kind: "flag",
      gives: "variation",
      letter: "x",
      kw: "diagonals",
      name: "Diagonals",
      words: "X",
      rule: "each of the two diagonals holds every number once too.",
    },
  },
  id: [{ walls: "area" }, { digits: "given", before: "," }],
  tiers: ["Easy"],
  names: {
    dup: "a placed number's row, column, block and area",
    single: "the only number left in a square",
    regionsFull: "every other number already placed",
    hiddenSingle: "the only square left for a number",
    set: "numbers already accounted for",
  },
  steps: {
    clean: told({ X: "flag" }, ({ X }) => ({
      ring: "cell",
      wordings: [
        {
          when: X,
          move: say`
            any number already in its square's row, column, block, diagonal or
            area
          `,
        },
        { move: say`any number already in its square's row, column, block or area` },
      ],
    })),
    note: told({ X: "flag", vs: "values", unruled: "flag" }, ({ X, vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`No number stands in ${ring()}'s row, column, block or area yet`,
          move: say`pencil in every one`,
        },
        {
          when: X,
          look: say`
            Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
            row, column, block, diagonal or area
          `,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
        {
          look: say`
            Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
            row, column, block or area
          `,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: told({ X: "flag", n: "number" }, ({ X }) => ({
      ring: "cell",
      wordings: [
        { when: X, move: say`row, column, block, diagonal or area` },
        { move: say`row, column, block or area` },
      ],
    })),
    regionsFull: told({ X: "flag", n: "number" }, ({ X, n }) => ({
      ring: "cell",
      wordings: [
        {
          when: X,
          look: say`
            Every other number is already in ${ring()}'s row, column, block,
            diagonal or area
          `,
          move: say`it can only be ${n}`,
        },
        {
          look: say`
            Every other number is already in ${ring()}'s row, column, block or
            area
          `,
          move: say`it can only be ${n}`,
        },
      ],
    })),
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    peer.placed({
      as: "areaCull",
      tier: "Easy",
      rung: "dup",
      with: ({ c }) => ({
        peer: from({ p: allCells }).where(({ p }) =>
          all(
            p.ne(c),
            call<"region area">("area", p).eq(call<"region area">("area", c)),
          ),
        ),
      }),
    }),
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Easy", rung: "set" },
  ],
});
