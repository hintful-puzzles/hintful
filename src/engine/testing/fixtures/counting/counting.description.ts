import {
  adj4,
  adj8,
  at,
  cells,
  known,
  per,
  place,
  range,
  strike,
  v as vOf,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { one, peer } from "../../../../language/kinds.ts";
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
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  type Term,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 6 });
const h = parameter({ min: 2, max: 6 });
const k = parameter({ min: 2, max: 4 });
const holds = define((L: Term<"line">, d: Num) =>
  cells(L).count((c) => call<"num">("value", c).eq(d)),
);
const perName = name<never>("per");
const countClue: ClueKind<"line"> = clue({
  at: "line",
  per: "value",
  value: range(0, cells(its.at).size),
  means: holds(its.at, perName).eq(its.v),
});
const lines = name<SetOf<"line">>("lines");
const domain = name<SetOf<"num">>("domain");
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "counting",
  produces: "numbers",
  sizes: { w, h, k },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, k) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, k)" } },
  define: { holds },
  shape: [
    from({ c: allCells })
      .in(({ c }) => ({ p: adj4(c) }))
      .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
  ],
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    numbers: { letters: true },
    done: { count: "number" },
    cornerCrosses: "touchless",
    boards: ["4x4k3", "4x4k4"],
    hintMarks: {
      ring: "the square the step fills in.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the row or column the step is about.",
    },
  },
  deal: {
    answer: "a letter a square, none beside its twin, built at random",
    count: "every letter",
    tier: "the one tier",
    sample: { build: true },
    hide: { count: { when: "removeClues" } },
  },
  settings: {
    k: {
      kind: "number",
      gives: "size",
      letter: "k",
      kw: "values",
      name: "Values",
      doc: "The letters each square may hold, from A.",
      min: 2,
      max: 4,
      default: 3,
      words: "{n} values",
      least: { touchless: 4 },
    },
    touchless: {
      kind: "flag",
      gives: "variation",
      letter: "D",
      kw: "touchless",
      name: "No diagonal touching",
      words: "touchless",
      rule: "no two alike corner to corner either.",
    },
    removeClues: {
      kind: "flag",
      letter: "R",
      kw: "remove-clues",
      name: "Remove clues",
      doc: "Hide as many numbers as the board stays unique without.",
      words: { on: "clues hidden", off: "every clue showing" },
      offBounds: { tiers: { Easy: { area: { min: 5 } } } },
    },
  },
  variations: {
    touchless: {
      add: {
        shape: [
          from({ c: allCells })
            .in(({ c }) => ({ p: adj8(c) }))
            .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
        ],
        techniques: [
          peer.placed({
            as: "placedCorner",
            tier: "Easy",
            with: ({ c }) => ({
              peer: from({ p: adj8(c) }).where(({ p }) =>
                all(p.notIn(adj4(c)), not(known(p))),
              ),
            }),
          }),
        ],
      },
    },
  },
  id: [{ numbers: "count", hidden: "-", closed: true }],
  tiers: ["Easy"],
  names: {
    dup: "a placed letter's neighbors",
    single: "the only letter left in a square",
    regionsFull: "every other letter beside it",
    full: "a line with all of a letter",
    room: "a line with just enough room for a letter",
  },
  steps: {
    clean: { ring: "cell", move: say`any letter already beside its square` },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`No letter stands beside ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "isn't", "aren't")} already beside ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`neighbors` },
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other letter is already beside ${ring()}`,
      move: say`it can only be ${n}`,
    })),
  },
  techniques: [
    peer.placed({
      as: "placed",
      tier: "Easy",
      with: ({ c }) => ({ peer: from({ p: adj4(c) }).where(({ p }) => not(known(p))) }),
    }),
    one.cell({ as: "single", tier: "Easy", with: () => ({}) }),
    rule(
      {
        id: "full",
        tier: "Easy",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .where(({ L, d, v }) => holds(L, d).ge(v)),
      },
      ({ q, L, d, v }) => ({
        conclude: all(
          holds(L, d).eq(v),
          from({ c: cells(L) })
            .where(({ c }) => not(known(c)))
            .every(({ c }) => strike(c, d)),
        ),
        says: {
          terms: { L, d, v, q },
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} already holds ${outline(q, say`all ${numeral(v)}`)}
            of its ${d}s
          `,
        },
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Easy",
        for: from({ L: lines })
          .in(() => ({ d: domain }))
          .let(({ L, d }) => ({ v: countClue.at(L, d) }))
          .where(({ L, d, v }) => v.gt(holds(L, d)))
          .let(({ L, d }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), d.in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, d, v, O }) => O.size.eq(v.minus(holds(L, d)))),
      },
      ({ L, d, O }) => ({
        conclude: O.every((c) => place(c, d)),
        says: {
          terms: { L, d },
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} has just enough squares
            left for its ${d}s
          `,
          move: say`${ring()} must be ${d}`,
        },
      }),
    ),
  ],
});
