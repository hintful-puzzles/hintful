import {
  adj4,
  cells,
  known,
  place,
  range,
  strike,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { one, peer } from "../../../../language/kinds.ts";
import { numeral, plural, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  type Num,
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
const holds = define((L: Term<"line">, d: Num) =>
  cells(L).count((c) => call<"num">("value", c).eq(d)),
);
const perName = name<never>("per");
const countClue: ClueKind<"line"> = clue({
  at: "line",
  per: [1, 3],
  value: range(0, cells(its.at).size),
  means: holds(its.at, perName).eq(its.v),
});
const twos = define(
  (L: Term<"line">): Term<"num"> =>
    cells(L).size.minus(countClue.at(L, 1)).minus(countClue.at(L, 3)),
);
const lines = name<SetOf<"line">>("lines");
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "ending",
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 3) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, 3)" } },
  define: { holds, twos },
  shape: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("value", c).ne(2))
      .in(({ c }) => ({ p: adj4(c) }))
      .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
  ],
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    ends: { start: [1], end: [3] },
    done: { count: "number" },
    boards: ["4x4", "5x3"],
    hintMarks: {
      ring: "the square the step fills in.",
      strike: "the notes the step crosses out.",
      outline: "the squares and numbers the step reasons from.",
      stripes: "the row or column the step is about.",
    },
  },
  deal: {
    answer: "a 1, 2 or 3 a square, no two 1s or 3s side by side, built at random",
    count: "every number, then each hidden while the board still finishes",
    tier: "the one tier",
    sample: { build: true },
    hide: "count",
  },
  id: [
    {
      numbers: "count",
      alphabet: true,
      byValue: true,
      order: "columns",
      hidden: ".",
      closed: true,
    },
  ],
  tiers: ["Easy"],
  names: {
    dup: "a placed 1 or 3's neighbors",
    single: "the only number left in a square",
    regionsFull: "every other number beside it",
    full: "a line with all of a number",
    room: "a line with just enough room for a number",
    twos: "a line with just enough room for its 2s",
  },
  steps: {
    clean: { ring: "cell", move: say`any 1 or 3 already beside its square` },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`No 1 or 3 stands beside ${ring()} yet`,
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
      look: say`Every other number is already beside ${ring()}`,
      move: say`it can only be ${n}`,
    })),
  },
  techniques: [
    peer.placed({
      as: "placed",
      tier: "Easy",
      rung: "dup",
      with: ({ c, n }) => ({
        peer: from({ p: adj4(c) }).where(({ p }) => all(n.ne(2), not(known(p)))),
      }),
    }),
    one.cell({ as: "single", tier: "Easy", with: () => ({}) }),
    rule(
      {
        id: "full",
        tier: "Easy",
        for: from({ L: lines })
          .in(() => ({ d: setOf<"num">(1, 3) }))
          .let(({ L, d }) => ({ v: countClue.at(L, d) }))
          .where(({ L, d, v }) => all(v.ge(0), holds(L, d).ge(v))),
      },
      ({ L, d, v }) => ({
        conclude: all(
          holds(L, d).eq(v),
          from({ c: cells(L) })
            .where(({ c }) => not(known(c)))
            .every(({ c }) => strike(c, d)),
        ),
        says: {
          terms: { d, v },
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} already holds all ${numeral(v)}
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
          .in(() => ({ d: setOf<"num">(1, 3) }))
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
          terms: { d },
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} has just enough squares
            left for its ${d}s
          `,
          move: say`${ring()} must be ${d}`,
        },
      }),
    ),
    rule(
      {
        id: "twos",
        tier: "Easy",
        for: from({ L: lines })
          .where(({ L }) =>
            all(
              countClue.at(L, 1).ge(0),
              countClue.at(L, 3).ge(0),
              twos(L).gt(holds(L, 2)),
            ),
          )
          .let(({ L }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), num(2).in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, O }) => O.size.eq(twos(L).minus(holds(L, 2)))),
      },
      ({ L, O }) => ({
        conclude: O.every((c) => place(c, 2)),
        says: {
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)}'s counts leave just
            enough squares for its 2s
          `,
          move: say`${ring()} must be 2`,
        },
      }),
    ),
  ],
});
