import {
  cells,
  first,
  index,
  known,
  nth,
  place,
  range,
  strike,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  parameter,
} from "../../../../language/game.ts";
import { one } from "../../../../language/kinds.ts";
import { outline, plural, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  type Term,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 5 });
const h = parameter({ min: 2, max: 5 });
const digit = define((k: Term<"clue board">, x: Cell, L: Term<"line">) =>
  nth(call<"list">("digits", k), index(x, cells(L))),
);
const reads = define((k: Term<"clue board">, L: Term<"line">) =>
  all(
    call<"list">("digits", k).size.eq(cells(L).size),
    cells(L).every((x) => call<"num">("value", x).eq(digit(k, x, L))),
  ),
);
const lines = name<SetOf<"line">>("lines");
const kName = name<never>("k");
const numbersClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { digits: { list: true, value: range(1, 3) } },
  means: lines.count((L) => reads(kName, L)).eq(1),
});
const fits = define((k: Term<"clue board">, L: Term<"line">) =>
  all(
    call<"list">("digits", k).size.eq(cells(L).size),
    cells(L).every((x) => digit(k, x, L).in(call<SetOf<"num">>("cand", x))),
  ),
);
const trueName = name<"bool">("true");

export default game({
  game: "listing",
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 3) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, 3)" } },
  define: { digit, reads, fits },
  shape: [lines.every((L) => clues(numbersClue).some((k) => reads(k, L)))],
  clues: { numbers: numbersClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    list: "numbers",
    boards: ["4x3"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the digits the step crosses out.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a digit a square, at random",
    numbers: "every line's",
    tier: "the one tier",
    sample: { uniform: true },
    records: {
      numbers: rule({ for: from({ L: lines }) }, ({ L }) => ({ digits: cells(L) })),
    },
    keep: from({ k: clues(numbersClue) })
      .in(() => ({ j: clues(numbersClue) }))
      .where(({ k, j }) => j.ne(k))
      .every(({ k, j }) => call<"list">("digits", j).ne(call<"list">("digits", k))),
  },
  id: [{ numbers: "numbers" }],
  tiers: ["Easy"],
  names: {
    single: "the only digit left in a square",
    narrow: "the digits a line's numbers allow",
    onlyLine: "a number only one line fits",
  },
  techniques: [
    one.cell({
      as: "single",
      tier: "Easy",
      with: ({ c, U }) => ({
        square: trueName,
        move: any(known(c), place(c, first(U))),
      }),
    }),
    rule(
      {
        id: "onlyLine",
        tier: "Easy",
        for: from({ k: clues(numbersClue) })
          .where(({ k }) => lines.count((M) => fits(k, M)).eq(1))
          .in(() => ({ L: lines }))
          .where(({ k, L }) =>
            all(
              fits(k, L),
              cells(L).some((x) => not(known(x))),
            ),
          ),
      },
      ({ k, L }) => ({
        conclude: from({ x: cells(L) })
          .where(({ x }) => not(known(x)))
          .every(({ x }) => place(x, digit(k, x, L))),
        says: {
          terms: { k },
          marks: { stripes: cells(L) },
          look: say`${ring(k, "this number")} fits only ${stripes("this line")}`,
        },
      }),
    ),
    rule(
      {
        id: "narrow",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ K: clues(numbersClue).where((k) => fits(k, L)) }))
          .in(({ L }) => ({ x: cells(L) }))
          .where(({ x }) => not(known(x))),
      },
      ({ L, K, x }) => ({
        conclude: from({ d: call<SetOf<"num">>("cand", x) })
          .where(({ d }) => not(K.some((k) => digit(k, x, L).eq(d))))
          .every(({ d }) => strike(x, d)),
        says: {
          terms: { K },
          marks: { stripes: cells(L) },
          look: say`
            ${outline(K, "no number")} that still fits ${stripes("this line")}
            puts ${name<never>("struckOr")} in ${ring()}
          `,
        },
      }),
    ),
  ],
  steps: {
    clean: {
      ring: "cell",
      move: say`nothing, since a digit rules out no other square`,
    },
    note: told({ unruled: "flag", vs: "values" }, ({ unruled, vs }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`Nothing rules out a digit in ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "is", "are")} still possible in ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other digit is ruled out in ${ring()}`,
      move: say`it can only be ${n}`,
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`no other square` },
  },
});
