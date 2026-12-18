import { cells, known, place, range, strike } from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { one } from "../../../../language/kinds.ts";
import {
  numeral,
  outline,
  plural,
  ring,
  say,
  stripes,
} from "../../../../language/say.ts";
import {
  all,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 8 });
const h = parameter({ min: 2, max: 8 });
const ones = define((L: Term<"line">) =>
  cells(L).count((c) => call<"num">("value", c).eq(1)),
);
const onesClue: ClueKind<"line"> = clue({
  at: "line",
  value: range(0, cells(its.at).size),
  means: ones(its.at).eq(its.v),
});
const others = define((c: Cell) =>
  cells(call<"region tile">("tile", c)).where((p) => p.ne(c)),
);
const allCells = name<SetOf<"cell">>("cells");
const lines = name<SetOf<"line">>("lines");
const dealt = name<never>("dealt");

export default game({
  game: "tiling",
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, regions: { tile: dealt }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, 2)" } },
  define: { others, ones },
  shape: [
    allCells.every((c) => cells(call<"region tile">("tile", c)).size.le(2)),
    from({ c: allCells })
      .in(({ c }) => ({ p: others(c) }))
      .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
  ],
  clues: { ones: onesClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    boards: ["4x4", "5x3"],
    hintMarks: {
      ring: "the square the step fills in.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the row or column the step is about.",
    },
  },
  deal: {
    tiles: "a random tiling, a square left alone where the area is odd",
    answer: "a 1 or 2 a square, a domino's ends apart, built at random",
    ones: "every number",
    tier: "the one tier",
    divide: { partition: "tile", dominoes: true },
    sample: { build: true },
  },
  id: [{ pairs: "tile" }, { numbers: "ones", before: "," }],
  tiers: ["Easy"],
  names: {
    dup: "a placed number's partner",
    regionsFull: "every other number ruled out by a placed one",
    single: "the only number left in a square",
    pair: "the other end of a domino",
    full: "a line with all its 1s",
    room: "a line with just enough room for its 1s",
  },
  steps: {
    clean: { ring: "cell", move: say`any number its domino's other end already holds` },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`Nothing rules out a number in ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "isn't", "aren't")} ruled out of ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`domino's other end` },
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`
        Its domino's other end already rules out the other number in ${ring()}
      `,
      move: say`it can only be ${n}`,
    })),
  },
  techniques: [
    rule(
      {
        id: "pair",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => known(c))
          .in(({ c }) => ({ p: others(c) }))
          .where(({ p }) => not(known(p))),
      },
      ({ c, p }) => ({
        conclude: place(p, num(3).minus(call<"num">("value", c))),
        says: told({ n: call<"num">("value", c) }, ({ n }) => ({
          marks: { outline: setOf(c) },
          look: say`${outline("The other end")} of ${ring()}'s domino holds ${n}`,
        })),
      }),
    ),
    one.cell({ as: "single", tier: "Easy", with: () => ({}) }),
    rule(
      {
        id: "full",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ v: onesClue.at(L) }))
          .where(({ L, v }) => all(v.ge(0), ones(L).ge(v))),
      },
      ({ L, v }) => ({
        conclude: all(
          ones(L).eq(v),
          from({ c: cells(L) })
            .where(({ c }) => not(known(c)))
            .every(({ c }) => strike(c, 1)),
        ),
        says: {
          terms: { v },
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} already holds all ${numeral(v)}
            of its 1s
          `,
        },
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ v: onesClue.at(L) }))
          .where(({ L, v }) => v.gt(ones(L)))
          .let(({ L }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), num(1).in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, v, O }) => O.size.eq(v.minus(ones(L)))),
      },
      ({ L, O }) => ({
        conclude: O.every((c) => place(c, 1)),
        says: {
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} has just enough squares
            left for its 1s
          `,
          move: say`${ring()} must be 1`,
        },
      }),
    ),
  ],
});
