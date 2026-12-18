import { cells, index, known, place, range } from "../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, ring, say, stripes } from "../../language/say.ts";
import {
  all,
  type Cell,
  call,
  filling,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  type Term,
} from "../../language/term.ts";

const w = parameter({ min: 4, max: 9 });
const h = parameter({ min: 4, max: 9 });
const sumClue = clue({
  at: "line",
  value: range(0, cells(its.at).size.times(cells(its.at).size.plus(1)).over(2)),
  complete: true,
  means: from({ c: cells(its.at) })
    .where(({ c }) => call<"num">("value", c).eq(1))
    .sum(({ c }) => index(c, cells(its.at)).plus(1))
    .eq(its.v),
});
const worth = define((L: Term<"line">, c: Cell) => index(c, cells(L)).plus(1));
const need = define((L: Term<"line">) =>
  sumClue.at(L).minus(
    from({ c: cells(L) })
      .where(({ c }) => call<"num">("value", c).eq(1))
      .sum(({ c }) => worth(L, c)),
  ),
);
const open = define((L: Term<"line">) => cells(L).where((c) => not(known(c))));
const trueName = name<"bool">("true");
const makes = define(
  (L: Term<"line">, O: Term<SetOf<"cell">>, k: Num, x: Cell, d: Num) =>
    filling({ f: O }, "cand")
      .where(({ f }) =>
        all(
          f.of(x).eq(d),
          from({ y: O })
            .where(({ y }) => f.of(y).eq(1))
            .sum(({ y }) => worth(L, y))
            .eq(k),
        ),
      )
      .some(() => trueName),
);
const lines = name<SetOf<"line">>("lines");
const rows = name<SetOf<"line">>("rows");
const cols = name<SetOf<"line">>("cols");
const i = name<never>("i");

export default game({
  game: "kakurasu",
  help: {
    rules: `Shade some of the squares. Each column is worth its number along the top,
from 1 at the left, and each row its number down the side, from 1 at the
top. The number past the end of a row is the sum of the column numbers of
its shaded squares, and the number below a column the sum of the row
numbers of its shaded squares.

Every puzzle has exactly one solution, and none needs a guess.`,
    controls: `${controls}

Hold Shift while moving the cursor to cross out the empty squares it
passes over, or Ctrl to turn shaded squares it passes over into crosses as
well.

You need not cross anything out to finish: the puzzle is solved as soon as
the shaded squares are all in place. A number past a row or column turns
red when its shaded squares add up to more than it, or when its crosses
leave it too little to reach it.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons
only from the numbers and the squares you have shaded and crossed out, so
it carries on from wherever you are; if a square you marked is wrong, it
asks you to fix the highlighted mistakes first. An *open* square, in its
words, is one you have neither shaded nor crossed out, and a *clear* one
is one that must be crossed out.

${hintMarks}

Its steps, easiest first:

- A row whose shaded squares already add up to its number has the rest
  clear, and one that needs every open square to reach it has them all
  shaded. An open square worth more than its row still needs is clear.
- On Normal boards, the ways to make what a row still needs from its open
  squares are read together: a square every way shades is shaded, and one
  no way shades is clear.

Each step reads a column the same way, by its row numbers.`,
    callouts: [
      rule(
        {
          for: from({ L: rows })
            .let(({ L }) => ({
              S: cells(L).where((c) => call<"num">("value", c).eq(1)),
            }))
            .where(({ S }) => S.size.gt(1)),
        },
        ({ L, S }) => ({
          marks: { outline: { shaded: S }, stripes: { row: cells(L) } },
          says: say`
            the column numbers of ${outline(marked("shaded"), "the shaded squares")}
            in ${stripes(marked("row"), "a row")} add up to the number past its
            end
          `,
        }),
      ),
      rule(
        {
          for: from({ L: cols })
            .let(({ L }) => ({
              S: cells(L).where((c) => call<"num">("value", c).eq(1)),
            }))
            .where(({ S }) => S.size.gt(1)),
        },
        ({ L, S }) => ({
          marks: { outline: { shaded: S }, stripes: { column: cells(L) } },
          says: say`
            the row numbers of ${outline(marked("shaded"), "the shaded squares")}
            in ${stripes(marked("column"), "a column")} add up to the number
            below it
          `,
        }),
      ),
    ],
  },
  catalog: {
    name: "Kakurasu",
    description: "Weighted shading puzzle",
    objective: "Shade squares so each row and column adds up to its number.",
    collection: "own",
    family: "shading",
  },
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { worth, need, open, makes },
  clues: { sum: sumClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    erase: "B",
    straight: true,
    labels: { start: i.plus(1) },
    boards: ["5x5", "5x7", "7x7"],
    hintMarks: {
      ring: "the squares the step decides. The sentence says what they must be.",
      stripes:
        'the row or column the sentence calls "this row" or "this column", and its number.',
    },
  },
  deal: {
    answer: "half of the squares shaded, at random",
    sum: "every row's and column's sum",
    tier: "one of the tiers, the board finished at it and not at the tier below",
    sample: { scatter: { value: 1, share: 0.5 }, rest: 2 },
  },
  tiers: ["Easy", "Normal"],
  names: {
    lineMet: "a line already at its number",
    lineFull: "a line needing every open square",
    tooMuch: "a square worth more than its line needs",
    everyWay: "a square every way uses",
    noWay: "a square no way uses",
  },
  techniques: [
    rule(
      {
        id: "lineMet",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ O: open(L) }))
          .where(({ L, O }) => all(O.size.gt(0), need(L).eq(0))),
      },
      ({ L, O }) => ({
        conclude: O.every((c) => place(c, 2)),
        says: {
          marks: { stripes: cells(L), reads: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)}'s shaded squares already
            make its number
          `,
          move: say`
            ${ring("its open square", "its open squares")} must be ${name<never>("unshaded")}
          `,
        },
      }),
    ),
    rule(
      {
        id: "lineFull",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ O: open(L) }))
          .let(({ L }) => ({ k: need(L) }))
          .where(({ L, O, k }) =>
            all(O.size.gt(0), k.gt(0), k.eq(O.sum((c) => worth(L, c)))),
          ),
      },
      ({ L, O, k }) => ({
        conclude: O.every((c) => place(c, 1)),
        says: {
          terms: { k },
          marks: { stripes: cells(L), reads: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} still needs ${k}, which
            takes every open square
          `,
          move: say`
            ${ring("the ringed square", "every ringed square")} must be ${name<never>("shaded")}
          `,
        },
      }),
    ),
    rule(
      {
        id: "tooMuch",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ k: need(L) }))
          .where(({ k }) => k.gt(0))
          .let(({ L, k }) => ({ S: open(L).where((c) => worth(L, c).gt(k)) }))
          .where(({ S }) => S.size.gt(0)),
      },
      ({ L, k, S }) => ({
        conclude: S.every((c) => place(c, 2)),
        says: {
          terms: { k },
          marks: { stripes: cells(L), reads: cells(L) },
          wordings: [
            {
              when: S.size.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs only ${k},
                and ${ring("the ringed square")} is worth more
              `,
              move: say`it must be ${name<never>("unshaded")}`,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs only ${k},
                and ${ring("the ringed squares")} are each worth more
              `,
              move: say`they must be ${name<never>("unshaded")}`,
            },
          ],
        },
      }),
    ),
    rule(
      {
        id: "everyWay",
        tier: "Normal",
        for: from({ L: lines })
          .let(({ L }) => ({ k: need(L) }))
          .let(({ L }) => ({ O: open(L) }))
          .where(({ O }) => O.size.gt(0))
          .let(({ L, k, O }) => ({ S: O.where((x) => not(makes(L, O, k, x, 2))) }))
          .where(({ S }) => S.size.gt(0)),
      },
      ({ L, k, O, S }) => ({
        conclude: S.every((x) => all(makes(L, O, k, x, 1), place(x, 1))),
        says: {
          terms: { k },
          marks: { stripes: cells(L), reads: cells(L) },
          wordings: [
            {
              when: S.size.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs ${k}, and
                every way to make it from its open squares shades ${ring("the ringed square")}
              `,
              move: say`it must be ${name<never>("shaded")}`,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs ${k}, and
                every way to make it shades ${ring("the ringed squares")}
              `,
              move: say`they must be ${name<never>("shaded")}`,
            },
          ],
        },
      }),
    ),
    rule(
      {
        id: "noWay",
        tier: "Normal",
        for: from({ L: lines })
          .let(({ L }) => ({ k: need(L) }))
          .let(({ L }) => ({ O: open(L) }))
          .where(({ O }) => O.size.gt(0))
          .let(({ L, k, O }) => ({ S: O.where((x) => not(makes(L, O, k, x, 1))) }))
          .where(({ S }) => S.size.gt(0)),
      },
      ({ L, k, O, S }) => ({
        conclude: S.every((x) => all(makes(L, O, k, x, 2), place(x, 2))),
        says: {
          terms: { k },
          marks: { stripes: cells(L), reads: cells(L) },
          wordings: [
            {
              when: S.size.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs ${k}, and no
                way to make it from its open squares shades ${ring("the ringed square")}
              `,
              move: say`it must be ${name<never>("unshaded")}`,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} still needs ${k}, and no
                way to make it from its open squares shades ${ring("any ringed square")}
              `,
              move: say`they must be ${name<never>("unshaded")}`,
            },
          ],
        },
      }),
    ),
  ],
});
