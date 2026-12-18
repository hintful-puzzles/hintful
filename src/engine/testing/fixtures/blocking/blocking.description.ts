import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { plural, ring, say } from "../../../../language/say.ts";
import { call, name, type SetOf, told } from "../../../../language/term.ts";

const acrossSize = parameter({ min: 2, max: 6 });
const down = parameter({ min: 1, max: 3 });
const valueName = name<never>("value");
const units = name<SetOf<"line">>("units");
const dealt = name<never>("dealt");

export default game({
  game: "blocking",
  produces: "latin",
  sizes: { across: acrossSize, down },
  space: {
    grid: { w: acrossSize.times(down), h: acrossSize.times(down) },
    regions: { box: call<never>("blocks", down, acrossSize) },
    units: ["box", "rows", "cols"],
  },
  answer: { value: { sort: "cell", domain: range(1, acrossSize.times(down)) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, across * down)" } },
  shape: [call<"bool">("latin", valueName, units)],
  variations: {
    Jigsaw: { replace: { space: { regions: { box: dealt } } } },
    X: { add: { space: { diagonals: true, units: ["diagonals"] } } },
  },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    boards: ["2x2", "2x3", "5j"],
    bounds: { longer: { max: 6 } },
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the row, column or block the step is about.",
    },
  },
  deal: {
    blocks:
      "cut by the sizes, or where they are one square wide connected blocks as large as a row that tile the board",
    answer: "searched under the blocks",
    given: "every square's number, then each hidden while the board still finishes",
    tier: "the one tier",
    divide: { partition: "box", equal: "w" },
    sample: { search: true },
    hide: "given",
  },
  settings: {
    blocks: {
      kind: "blocks",
      letter: "j",
      columns: {
        kw: "columns-of-sub-blocks",
        name: "Columns of sub-blocks",
        doc: "How many blocks the grid has across and down.",
      },
      rows: { kw: "rows-of-sub-blocks", name: "Rows of sub-blocks" },
      rulesets: {
        Standard: "The blocks are rectangles.",
        Jigsaw: "The blocks are irregular shapes.",
      },
    },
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
  id: [
    { blocks: "box", after: ",", counts: false },
    { digits: "given", apart: "_" },
  ],
  tiers: ["Easy"],
  names: {
    dup: "a placed number's row, column and block",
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
          move: say`any number already in its square's row, column, block or diagonal`,
        },
        { move: say`any number already in its square's row, column or block` },
      ],
    })),
    note: told({ X: "flag", vs: "values", unruled: "flag" }, ({ X, vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`No number stands in ${ring()}'s row, column or block yet`,
          move: say`pencil in every one`,
        },
        {
          when: X,
          look: say`
            Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
            row, column, block or diagonal
          `,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
        {
          look: say`
            Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
            row, column or block
          `,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: told({ X: "flag", n: "number" }, ({ X }) => ({
      ring: "cell",
      wordings: [
        { when: X, move: say`row, column, block or diagonal` },
        { move: say`row, column or block` },
      ],
    })),
    regionsFull: told({ X: "flag", n: "number" }, ({ X, n }) => ({
      ring: "cell",
      wordings: [
        {
          when: X,
          look: say`
            Every other number is already in ${ring()}'s row, column, block or
            diagonal
          `,
          move: say`it can only be ${n}`,
        },
        {
          look: say`Every other number is already in ${ring()}'s row, column or block`,
          move: say`it can only be ${n}`,
        },
      ],
    })),
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Easy", rung: "set" },
  ],
});
