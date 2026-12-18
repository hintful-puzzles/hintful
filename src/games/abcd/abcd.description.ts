import {
  adj4,
  adj8,
  at,
  cells,
  index,
  known,
  per,
  place,
  range,
  stretch,
  strike,
  v as vOf,
} from "../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { one as oneOf, peer } from "../../language/kinds.ts";
import {
  marked,
  noun,
  numeral,
  outline,
  plural,
  type Ref,
  ring,
  say,
  stripes,
  when,
} from "../../language/say.ts";
import {
  all,
  type Bool,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const nSize = parameter({ min: 3, max: 9 });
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
const most = define((L: Term<"line">, O: Term<SetOf<"cell">>) =>
  O.count((c) =>
    index(c, stretch(L, c, O))
      .mod(2)
      .eq(0),
  ),
);
const around = (noDiagonal: Bool) =>
  when(
    noDiagonal,
    say`touching ${ring()}, even at a corner`,
    say`beside, above or below ${ring()}`,
  );
const needs = (one: Bool, more: Bool, d: Ref, need: Num) =>
  when(
    one,
    say`one ${when(more, say`more ${d}`, say`${d}`)}`,
    say`${numeral(need)} ${when(more, say`more ${d}s`, say`${d}s`)}`,
  );
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "abcd",
  catalog: {
    name: "ABCD",
    description: "Letter placement puzzle",
    objective:
      "Place letters according to the numbers. Identical letters cannot touch.",
    collection: "unreleased",
    family: "numbers",
    similar: "ABC-Kombi",
  },
  help: {
    rules: `You're given an empty grid, and several rows of numbers on the side. You have to write a letter in every empty cell, following these rules:

1. The numbers on the edge indicate how many instances of a specific letter appear in that row or column.
2. Identical letters cannot be horizontally or vertically adjacent.

One setting adds to the second rule, and a board's name in the Type menu says when it is on:

{{modifiers}}`,
    controls: `Left-click to select a cell, then type a letter on your keyboard to enter it. Press Backspace or Space to clear a cell.

Right-click a cell, then type a letter to add a pencil mark. Pencil marks can be used for any purpose. {{sticky-pencil}}

You can also use the arrow keys to move the selected cell around. Press Enter to toggle between entering letters and entering pencil marks.

{{mark-all}} Once every empty cell has marks, the press crosses out a letter where a neighboring cell already holds it.`,
    origins: `The inventor of this type is unknown. This puzzle is also known under the names *ABCD Puzzle*, *ABC-Kombi* or *ABCD-Rätsel*.

More information: https://www.janko.at/Raetsel/Abc-Kombi/index.htm`,
    hints: `**Hint** explains the next step rather than simply making it. It starts by filling in every cell's pencil marks (the same as pressing **Fill marks**), then works from your own marks, so as long as none of them has crossed out a cell's answer it carries on from wherever you are. If you would rather it leave a cell unmarked until a step needs it, set **Hints pencil in** to **Only as needed** in the preferences: a cell with no marks then counts as holding every letter not already beside it.

${hintMarks}

Most steps are the plain rules at work: a cell with only one pencil mark left, a letter crossed out beside the same letter, or a row that already holds as many of a letter as its number says. One idea goes further. Since no two of the same letter may touch, a stretch of empty cells can hold at most every other cell's worth: 3 in a stretch of 5, 1 in a stretch of 2. When the stretches of a row that can take a letter hold at most exactly as many as the row still needs, every stretch must be full, and a full stretch of odd length has only one shape: that letter in its first cell, its last, and every other cell between.

On an Unreasonable board there comes a point where none of these settles
another cell, and the hint says that nothing further follows by deduction
instead of choosing for you. On some boards that is the very first step.
Save your position, try a letter, and it carries on from whatever you enter.`,
    callouts: [
      rule(
        {
          for: from({ q: clues(countClue) })
            .let(({ q }) => ({ L: at(q) }))
            .let(({ q, L }) => ({
              S: cells(L).where((c) => call<"num">("value", c).eq(per(q))),
            }))
            .where(({ S }) => S.size.gt(1)),
        },
        ({ L, S }) => ({
          marks: { outline: { same: S }, stripes: { line: cells(L) } },
          says: say`
            ${outline(marked("same"), "a letter")} appears in ${stripes(marked("line"), "its row or column")}
            as often as its number on the edge says
          `,
        }),
      ),
      rule({ for: from({ c: allCells }) }, ({ c }) => ({
        marks: { outline: { letter: setOf(c) }, stripes: { beside: adj4(c) } },
        says: say`
          ${outline(marked("letter"), "a letter")} is different from ${stripes(marked("beside"), "every letter beside it")}
        `,
      })),
    ],
  },
  produces: "numbers",
  words: { cell: "cell" },
  sizes: { w, h, n: nSize },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, nSize) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, n)" } },
  define: { holds, most },
  shape: [
    from({ c: allCells })
      .in(({ c }) => ({ p: adj4(c) }))
      .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
  ],
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    numbers: { letters: true },
    cornerCrosses: "noDiagonal",
    boards: ["4x4n4", "5x5n4", "5x7n4", "6x8n4", "6x9n3"],
    default: "5x5n4",
    variants: [
      { board: "5x5n4", with: ["removeClues"], tier: "Easy" },
      { board: "6x6n5", with: ["noDiagonal"], tier: "Easy" },
    ],
    hintMarks: {
      ring: "the cell the step fills in with a letter.",
      strike: "the pencil marks the step crosses out.",
      outline:
        'the particular cells the reason rests on: "this cell", whose pencil marks it crosses out, the letters a row already holds, the cells that can still take a letter, or the letter just placed. The number the sentence reads ("its one A", "needs 2 more Bs") is drawn in the hint color among the clues.',
      stripes: 'the row or column the step reasons from: "this row", "this column".',
    },
  },
  deal: {
    answer: "a letter a square, at random, none beside its twin",
    count: "every number, or as many hidden as the answer stays unique without",
    tier: "one of the tiers",
    sample: { build: true },
    hide: { count: { when: "removeClues" } },
  },
  settings: {
    n: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "letters",
      name: "Letters",
      doc: "The amount of different letters that can appear in the puzzle. Without diagonal touching there must be at least 5.",
      min: 3,
      max: 9,
      default: 4,
      words: "{n} letters",
      least: { noDiagonal: 5 },
    },
    noDiagonal: {
      kind: "flag",
      gives: "variation",
      letter: "D",
      kw: "no-diagonal-touching",
      name: "No diagonal touching",
      words: "no diagonal",
      rule: "identical letters cannot be diagonally adjacent either.",
      note: "Counter-intuitively this <em>raises</em> the size limit described above rather than lowering it, the extra restriction gives you more to reason from, so larger boards still work out to a single solution.",
    },
    removeClues: {
      kind: "flag",
      letter: "R",
      kw: "remove-clues",
      name: "Remove clues",
      doc: "When enabled, some of the number clues are hidden, as many as can go while the puzzle still has one solution at its difficulty. An Easy puzzle stays one the rules alone finish, with less to read them from.",
      words: { on: "clues hidden", off: "every clue showing" },
      offBounds: { tiers: { Unreasonable: { area: { min: 10 } } } },
    },
  },
  id: [{ numbers: "count", hidden: "-", closed: true }],
  variations: {
    noDiagonal: {
      add: {
        shape: [
          from({ c: allCells })
            .in(({ c }) => ({ p: adj8(c) }))
            .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
        ],
        techniques: [
          peer.placed({
            as: "placedDiagonal",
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
  tiers: ["Easy", "Unreasonable"],
  names: {
    dup: "a placed letter's neighbors",
    single: "the only letter left in a square",
    regionsFull: "every other letter beside it",
    satisfied: "a line with enough of a letter",
    packed: "stretches with no room to spare",
  },
  techniques: [
    peer.placed({
      as: "placed",
      tier: "Easy",
      with: ({ c }) => ({ peer: from({ p: adj4(c) }).where(({ p }) => not(known(p))) }),
    }),
    rule(
      {
        id: "satisfied",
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
          shown: "value",
          marks: {
            stripes: cells(L),
            outline: cells(L).where((c) =>
              all(known(c), call<"num">("value", c).eq(d)),
            ),
          },
          wordings: [
            {
              when: v.eq(0),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} must hold ${outline(q, say`no ${d}`)}
              `,
            },
            {
              when: v.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} already holds ${outline(q, "its one")}
                ${outline(say`${d}`)}
              `,
            },
            {
              when: v.eq(2),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} already holds ${outline(q, "both its")}
                ${outline(say`${d}s`)}
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} already holds ${outline(q, say`all ${numeral(v)} of its`)}
                ${outline(say`${d}s`)}
              `,
            },
          ],
        },
      }),
    ),
    oneOf.cell({ as: "single", tier: "Easy", with: () => ({}) }),
    rule(
      {
        id: "runs",
        tier: "Easy",
        rung: "packed",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .where(({ L, d, v }) => v.gt(holds(L, d)))
          .let(({ L, d }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), d.in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, d, v, O }) => most(L, O).eq(v.minus(holds(L, d)))),
      },
      ({ q, L, d, v, O }) => ({
        conclude: from({ c: O })
          .where(({ c }) =>
            all(
              stretch(L, c, O).size.mod(2).eq(1),
              index(c, stretch(L, c, O))
                .mod(2)
                .eq(0),
            ),
          )
          .every(({ c }) => place(c, d)),
        says: told(
          {
            L,
            d,
            q,
            need: v.minus(holds(L, d)),
            one: v.minus(holds(L, d)).eq(1),
            more: holds(L, d).gt(0),
          },
          ({ need, one, more }) => ({
            shown: "legs",
            marks: { stripes: cells(L), outline: O },
            again: stripes(say`the same striped ${name<never>("unit")}`),
            later: say`${ring()} must be ${d} too`,
            move: say`${ring()} must be ${d}`,
            wordings: [
              {
                when: O.size.eq(1),
                look: say`
                  ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, needs(one, more, d, need))}
                  and no other ${noun} in it can take one
                `,
              },
              {
                when: O.size.eq(v.minus(holds(L, d))),
                look: say`
                  ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, needs(one, more, d, need))}
                  and only ${outline(
                    say`the outlined ${noun}`,
                    say`the outlined ${name<never>("nouns")}`,
                  )} can take one
                `,
              },
              {
                look: say`
                  ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, needs(one, more, d, need))},
                  and ${outline(
                    say`the outlined ${noun}`,
                    say`the outlined ${name<never>("nouns")}`,
                  )} fit only ${numeral(need)} apart
                `,
                follows: say`each stretch is full`,
              },
            ],
          }),
        ),
      }),
    ),
  ],
  steps: {
    clean: told({ noDiagonal: "flag" }, ({ noDiagonal }) => ({
      ring: "cell",
      move: say`
        any letter already ${when(
          noDiagonal,
          "touching its cell, even at a corner",
          "beside, above or below its cell",
        )}
      `,
    })),
    note: told(
      { noDiagonal: "flag", unruled: "flag", vs: "values" },
      ({ noDiagonal, unruled, vs }) => ({
        ring: "cell",
        wordings: [
          {
            when: unruled,
            look: say`No letter stands next to ${ring()} yet`,
            move: say`pencil in every one`,
          },
          {
            look: say`
              Only ${vs} ${plural(vs, "isn't", "aren't")} already ${around(noDiagonal)}
            `,
            move: say`pencil ${plural(vs, "it", "them")} in`,
          },
        ],
      }),
    ),
    regionsFull: told({ noDiagonal: "flag", n: "number" }, ({ noDiagonal, n }) => ({
      ring: "cell",
      look: say`Every other letter is already ${around(noDiagonal)}`,
      move: say`it can only be ${n}`,
    })),
    cull: told({ noDiagonal: "flag", n: "number" }, ({ noDiagonal }) => ({
      ring: "cell",
      move: when(noDiagonal, "eight neighbors", "four neighbors"),
    })),
  },
});
