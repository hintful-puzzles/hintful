import {
  cells,
  first,
  index,
  known,
  nth,
  place,
  range,
  stretch,
  strike,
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

const w = parameter({ min: 3, max: 9 });
const h = parameter({ min: 3, max: 9 });
const wallClue = clue({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).eq(10),
});
const allCells = name<SetOf<"cell">>("cells");
const open = define(allCells.where((c) => wallClue.at(c).lt(0)));
const run = define((L: Term<"line">, c: Cell) => stretch(L, c, open));
const head = define((L: Term<"line">, c: Cell) =>
  all(wallClue.at(c).lt(0), run(L, c).size.ge(2), first(run(L, c)).eq(c)),
);
const digit = define((k: Term<"clue board">, x: Cell, R: Term<SetOf<"cell">>) =>
  nth(call<"list">("digits", k), index(x, R)),
);
const reads = define((k: Term<"clue board">, R: Term<SetOf<"cell">>) =>
  all(
    call<"list">("digits", k).size.eq(R.size),
    R.every((x) => call<"num">("value", x).eq(digit(k, x, R))),
  ),
);
const lines = name<SetOf<"line">>("lines");
const kName = name<never>("k");
const numbersClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { digits: { list: true, value: range(1, 9) } },
  means: from({ L: lines })
    .in(({ L }) => ({ c: cells(L) }))
    .where(({ L, c }) => all(head(L, c), reads(kName, run(L, c))))
    .count()
    .eq(1),
});
const fits = define((k: Term<"clue board">, R: Term<SetOf<"cell">>) =>
  all(
    call<"list">("digits", k).size.eq(R.size),
    R.every((x) => digit(k, x, R).in(call<SetOf<"num">>("cand", x))),
  ),
);
const trueName = name<"bool">("true");
const cName = name<never>("c");

export default game({
  game: "running",
  produces: "numbers",
  words: { value: "digit" },
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 10).where((d) => d.eq(10).eq(wallClue.at(cName).ge(0))),
    },
  },
  marks: { cand: { sort: "cell", notation: "set of range(1, 10)" } },
  define: { open, run, head, digit, reads, fits },
  shape: [
    from({ L: lines })
      .in(({ L }) => ({ c: cells(L) }))
      .where(({ L, c }) => head(L, c))
      .every(({ L, c }) => clues(numbersClue).some((k) => reads(k, run(L, c)))),
  ],
  clues: { wall: wallClue, numbers: numbersClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    given: { 10: { glyph: "###", paint: "wall" } },
    list: "numbers",
    along: {
      advance: {
        kw: "auto-advance",
        name: "Typing a digit moves the selection along its run",
      },
      wash: { kw: "highlight-runs", name: "Wash the runs through the selected square" },
      panel: { record: "number", site: "run" },
    },
    boards: ["5x4"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the digits the step crosses out.",
      stripes: "the run the step is about.",
    },
  },
  deal: {
    wall: "walls the opening leaves, symmetric as asked",
    answer: "a digit a square, at random",
    numbers: "every run's",
    tier: "the one tier",
    sample: {
      first: {
        value: 10,
        opened: { symmetry: "halfTurn", when: "symmetric" },
        keep: from({ L: lines })
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ L, c }) => head(L, c))
          .every(({ L, c }) => run(L, c).size.le(4)),
      },
      uniform: true,
    },
    records: {
      numbers: rule(
        {
          for: from({ L: lines })
            .in(({ L }) => ({ c: cells(L) }))
            .where(({ L, c }) => head(L, c)),
        },
        ({ L, c }) => ({ digits: run(L, c) }),
      ),
    },
    keep: from({ k: clues(numbersClue) })
      .in(() => ({ j: clues(numbersClue) }))
      .where(({ k, j }) => j.ne(k))
      .every(({ k, j }) => call<"list">("digits", j).ne(call<"list">("digits", k))),
  },
  settings: {
    symmetric: {
      kind: "flag",
      letter: "S",
      kw: "symmetric-walls",
      name: "Symmetric walls",
      doc: "The walls are the same turned half round.",
    },
  },
  id: [{ spans: "wall" }, { numbers: "numbers", before: "," }],
  tiers: ["Easy"],
  names: {
    single: "the only digit left in a square",
    narrow: "the digits a run's numbers allow",
    onlyRun: "a number only one run fits",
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
        id: "onlyRun",
        tier: "Easy",
        for: from({ k: clues(numbersClue) })
          .where(({ k }) =>
            from({ M: lines })
              .in(({ M }) => ({ b: cells(M) }))
              .where(({ M, b }) => all(head(M, b), fits(k, run(M, b))))
              .count()
              .eq(1),
          )
          .in(() => ({ L: lines }))
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ k, L, c }) => all(head(L, c), fits(k, run(L, c))))
          .let(({ L, c }) => ({ R: run(L, c) }))
          .where(({ R }) => R.some((x) => not(known(x)))),
      },
      ({ k, R }) => ({
        conclude: from({ x: R })
          .where(({ x }) => not(known(x)))
          .every(({ x }) => place(x, digit(k, x, R))),
        says: {
          terms: { k },
          shown: "whole",
          marks: { stripes: R },
          look: say`${ring(k, "this number")} fits only ${stripes("this run")}`,
        },
      }),
    ),
    rule(
      {
        id: "narrow",
        tier: "Easy",
        for: from({ L: lines })
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ L, c }) => head(L, c))
          .let(({ L, c }) => ({ R: run(L, c) }))
          .let(({ R }) => ({ K: clues(numbersClue).where((k) => fits(k, R)) }))
          .in(({ R }) => ({ x: R }))
          .where(({ x }) => not(known(x))),
      },
      ({ R, K, x }) => ({
        conclude: from({ d: call<SetOf<"num">>("cand", x) })
          .where(({ d }) => not(K.some((k) => digit(k, x, R).eq(d))))
          .every(({ d }) => strike(x, d)),
        says: {
          terms: { K },
          marks: { stripes: R },
          look: say`
            ${outline(K, "no number")} that still fits ${stripes("this run")}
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
