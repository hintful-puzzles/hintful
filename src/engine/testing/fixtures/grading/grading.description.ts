import { cells, known, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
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

const w = parameter({ min: 4, max: 6 });
const sumClue = clue({
  at: "cage",
  complete: true,
  value: range(1, cells(its.at).size.times(w)),
  means: cells(its.at)
    .sum((c) => call<"num">("value", c))
    .eq(its.v),
});
const owed = define((r: Term<"region cage">) =>
  sumClue.at(r).minus(
    from({ c: cells(r) })
      .where(({ c }) => known(c))
      .sum(({ c }) => call<"num">("value", c)),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const cage = name<SetOf<"region cage">>("cage");
const none = name<never>("none");
const dealt = name<never>("dealt");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "grading",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, regions: { cage: dealt }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [
    call<"bool">("latin", valueName, lines),
    cage.every((r) => cells(r).distinct((c) => call<"num">("value", c))),
  ],
  clues: { sum: sumClue },
  define: { owed },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    signs: { sum: "+" },
    boards: ["4x4", "5x5"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      stripes: "the cage or the line the step is about.",
    },
  },
  deal: {
    cage: "the squares in dominoes and then small cages, at random",
    answer: "searched under the cages",
    sum: "a cage's sum",
    given: "every square's number, then each hidden while the board still finishes",
    tier: "one of the tiers",
    sample: { search: true },
    divide: { partition: "cage", pairs: 0.75, most: 4 },
    hide: "given",
  },
  id: [
    { blocks: "cage" },
    { parts: "cage", before: ",", codes: { a: "sum" } },
    { digits: "given", before: "," },
  ],
  tiers: ["Easy", "Normal"],
  scales: { cages: ["Last", "Sets"] },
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
    clean: {
      ring: "cell",
      move: say`any number already in its square's row, column or cage`,
    },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`No number stands in ${ring()}'s row, column or cage yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`
            Only ${vs} ${plural(vs, "isn't", "aren't")} already in ${ring()}'s
            row, column or cage
          `,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`row, column or cage` },
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other number is already in ${ring()}'s row, column or cage`,
      move: say`it can only be ${n}`,
    })),
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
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
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    sum.last({
      as: "cageLast",
      tier: "Last",
      group: from({ r: cage })
        .where(({ r }) => sumClue.at(r).ne(none))
        .let(({ r }) => ({ K: cells(r).where((c) => not(known(c))) }))
        .let(({ r }) => ({ t: owed(r) })),
      with: ({ K, t }) => ({ set: K, total: t }),
      says: ({ r, t }) => ({
        terms: { r, t },
        marks: { stripes: cells(r) },
        look: say`${stripes("This cage")}'s other squares leave ${numeral(t)}`,
        move: say`${ring("its last square")} must be ${numeral(t)}`,
      }),
    }),
    sum.sets({
      as: "cageSets",
      tier: "Sets",
      group: from({ r: cage })
        .where(({ r }) => sumClue.at(r).ne(none))
        .let(({ r }) => ({ K: cells(r).where((c) => not(known(c))) }))
        .let(({ r }) => ({ t: owed(r) }))
        .where(({ K, t }) => all(t.ne(0), K.size.gt(1))),
      with: ({ K, t }) => ({ set: K, total: t }),
      says: ({ r, t }) => ({
        terms: { r, t },
        marks: { stripes: cells(r) },
        look: say`
          No set of different numbers that makes ${numeral(t)} in ${stripes("this cage")}
          has ${name<never>("struckOr")}
        `,
      }),
    }),
    { use: "latin.set", tier: "Normal", rung: "set" },
  ],
});
