import { cells, known, range } from "../../../../language/builtins.ts";
import { define, game, its, parameter } from "../../../../language/game.ts";
import { peer, sum } from "../../../../language/kinds.ts";
import { numeral, plural, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  not,
  type SetOf,
  type Term,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 7 });
const total = name<never>("total");
const owed = define((r: Term<"region cage">) =>
  call<"num">("clue", total, r).minus(
    from({ c: cells(r) })
      .where(({ c }) => known(c))
      .sum(({ c }) => call<"num">("value", c)),
  ),
);
const valueName = name<never>("value");
const units = name<SetOf<"line">>("units");
const dealt = name<never>("dealt");
const cage = name<SetOf<"region cage">>("cage");
const vName = name<never>("v");
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");

export default game({
  game: "dividing",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [call<"bool">("latin", valueName, units)],
  variations: {
    Cages: {
      add: {
        space: { regions: { cage: dealt } },
        shape: [cage.every((r) => cells(r).distinct((c) => call<"num">("value", c)))],
        clues: {
          total: {
            at: "cage",
            complete: true,
            value: range(1, 28),
            means: cells(its.at)
              .sum((c) => call<"num">("value", c))
              .eq(vName),
          },
        },
        techniques: [
          peer.placed({
            as: "cageCull",
            tier: "Easy",
            rung: "dup",
            with: ({ c }) => ({
              peer: from({ p: allCells }).where(({ p }) =>
                all(
                  p.ne(c),
                  call<"region cage">("cage", p).eq(call<"region cage">("cage", c)),
                ),
              ),
            }),
          }),
          sum.last({
            as: "cageLast",
            tier: "Easy",
            group: from({ r: cage })
              .where(({ r }) => call<"num">("clue", total, r).ne(none))
              .let(({ r }) => ({ K: cells(r).where((c) => not(known(c))) }))
              .let(({ r }) => ({ t: owed(r) })),
            with: ({ K, t }) => ({ set: K, total: t }),
            says: ({ r, t }) => ({
              terms: { t },
              marks: { stripes: cells(r) },
              look: say`${stripes("This cage")}'s other squares leave ${numeral(t)}`,
              move: say`${ring("its last square")} must be ${t}`,
            }),
          }),
          sum.sets({
            as: "cageSets",
            tier: "Easy",
            group: from({ r: cage })
              .where(({ r }) => call<"num">("clue", total, r).ne(none))
              .let(({ r }) => ({ K: cells(r).where((c) => not(known(c))) }))
              .let(({ r }) => ({ t: owed(r) }))
              .where(({ K, t }) => all(t.ne(0), K.size.gt(1))),
            with: ({ K, t }) => ({ set: K, total: t }),
            says: ({ r, t }) => ({
              terms: { t },
              marks: { stripes: cells(r) },
              look: say`
                No set of different numbers that makes ${numeral(t)} in ${stripes("this cage")}
                has ${name<never>("struckOr")}
              `,
            }),
          }),
        ],
      },
    },
  },
  define: { owed },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    boards: ["4x4", "5x5"],
    variants: [{ board: "4x4", with: ["Cages"], tier: "Easy" }],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      stripes: "the cage or the line the step is about.",
    },
  },
  deal: {
    cage: "under Cages, the squares in dominoes and then cages of three, at random",
    answer: "searched under the cages",
    total: "a cage's sum",
    given:
      "every square's number, then each hidden while the board still finishes; under Cages, every one",
    tier: "the one tier",
    sample: { search: true },
    divide: { partition: "cage", pairs: 0.75, most: 3 },
    hide: { given: { whole: { with: "Cages" } } },
  },
  settings: {
    Cages: {
      kind: "flag",
      gives: "variation",
      letter: "k",
      kw: "cages",
      name: "Cages",
      words: "Cages",
      rule: "cages show their sums in place of given numbers.",
      bounds: { longer: { max: 5 } },
    },
  },
  id: [
    { digits: "given", apart: "_" },
    { blocks: "cage", before: ",", counts: false },
    { digits: "total", apart: "_", before: "," },
  ],
  tiers: ["Easy"],
  names: {
    dup: "a placed number's row and column",
    single: "the only number left in a square",
    regionsFull: "every other number already placed",
    hiddenSingle: "the only square left for a number",
    set: "numbers already accounted for",
    cageLast: "a cage's last square",
    cageSets: "the sets that make a cage's sum",
  },
  steps: {
    clean: told({ Cages: "flag" }, ({ Cages }) => ({
      ring: "cell",
      wordings: [
        {
          when: Cages,
          move: say`any number already in its square's row, column or cage`,
        },
        { move: say`any number already in its square's row or column` },
      ],
    })),
    note: told(
      { Cages: "flag", vs: "values", unruled: "flag" },
      ({ Cages, vs, unruled }) => ({
        ring: "cell",
        wordings: [
          {
            when: unruled,
            look: say`No number stands in ${ring()}'s row or column yet`,
            move: say`pencil in every one`,
          },
          {
            when: Cages,
            look: say`
              Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
              row, column or cage
            `,
            move: say`pencil ${plural(vs, "it", "them")} in`,
          },
          {
            look: say`
              Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
              row or column
            `,
            move: say`pencil ${plural(vs, "it", "them")} in`,
          },
        ],
      }),
    ),
    cull: told({ Cages: "flag", n: "number" }, ({ Cages }) => ({
      ring: "cell",
      wordings: [
        { when: Cages, move: say`row, column or cage` },
        { move: say`row or column` },
      ],
    })),
    regionsFull: told({ Cages: "flag", n: "number" }, ({ Cages, n }) => ({
      ring: "cell",
      wordings: [
        {
          when: Cages,
          look: say`Every other number is already in ${ring()}'s row, column or cage`,
          move: say`it can only be ${n}`,
        },
        {
          look: say`Every other number is already in ${ring()}'s row or column`,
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
