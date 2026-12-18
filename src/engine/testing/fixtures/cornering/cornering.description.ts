import {
  abs,
  across,
  cells,
  corners,
  range,
  strike,
} from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { numeral, outline, say } from "../../../../language/say.ts";
import {
  all,
  any,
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

const w = parameter({ min: 3, max: 6 });
const sumClue = clue({
  at: "corner",
  value: range(2, num(2).times(w)),
  means: cells(its.at).every((c) =>
    call<"num">("value", c)
      .plus(call<"num">("value", across(its.at, c)))
      .eq(its.v),
  ),
});
const differenceClue = clue({
  at: "corner",
  value: range(1, w.minus(1)),
  means: cells(its.at).every((c) =>
    abs(call<"num">("value", c).minus(call<"num">("value", across(its.at, c)))).eq(
      its.v,
    ),
  ),
});
const sameClue = clue({
  at: "corner",
  value: range(0, 0),
  means: cells(its.at).every((c) =>
    call<"num">("value", c).eq(call<"num">("value", across(its.at, c))),
  ),
});
const parityClue = clue({
  at: "corner",
  value: range(0, 1),
  means: cells(its.at).every((c) => call<"num">("value", c).mod(2).eq(its.v)),
});
const none = name<never>("none");
const makes = define((k: Term<"corner">, d: Num, e: Num) =>
  all(
    any(sumClue.at(k).eq(none), d.plus(e).eq(sumClue.at(k))),
    any(differenceClue.at(k).eq(none), abs(d.minus(e)).eq(differenceClue.at(k))),
    any(sameClue.at(k).eq(none), d.eq(e)),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const trueName = name<"bool">("true");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "cornering",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, corners: true, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  define: { makes },
  shape: [call<"bool">("latin", valueName, lines)],
  clues: {
    sum: sumClue,
    difference: differenceClue,
    same: sameClue,
    parity: parityClue,
  },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    signs: { sum: "+", difference: "−", same: "=", parity: ["E", "O"] },
    hintNotes: "implicit",
    boards: ["4x4", "5x5"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the two squares a corner's clue joins.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's number, then each hidden while the board still finishes",
    sum: "every corner's clue, then each hidden while the board still finishes",
    tier: "one of the tiers",
    sample: { latin: true },
    hide: {
      given: { first: true },
      sum: null,
      difference: null,
      same: null,
      parity: null,
    },
    oneKind: { kinds: ["sum", "difference", "same", "parity"], pick: "first" },
  },
  settings: {
    clueTypes: {
      kind: "set",
      after: "tier",
      members: [
        {
          letter: "A",
          kind: "sum",
          kw: "sum-clues",
          name: "Sum clues",
          doc: "Allows sum clues to appear.",
          word: "sum",
        },
        {
          letter: "S",
          kind: "difference",
          kw: "difference-clues",
          name: "Difference clues",
          doc: "Allows difference clues to appear.",
          word: "difference",
        },
        {
          letter: "E",
          kind: "same",
          kw: "same-clues",
          name: "Same clues",
          doc: "Allows same clues to appear.",
          word: "same",
        },
        {
          letter: "O",
          kind: "parity",
          kw: "parity-clues",
          name: "Parity clues",
          doc: "Allows E and O clues to appear.",
          word: "parity",
        },
      ],
    },
  },
  id: [
    { digits: "given" },
    {
      codes: { A: "sum", S: "difference", S0: "same 0", E: "parity 0", O: "parity 1" },
      before: ",",
      always: true,
    },
  ],
  tiers: ["Easy", "Normal"],
  names: {
    dup: "a placed number's row and column",
    single: "the only number left in a square",
    regionsFull: "every other number already placed",
    hiddenSingle: "the only square left for a number",
    pair: "what a corner's clue allows",
    parity: "what a corner's parity allows",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    rule(
      {
        id: "parity",
        tier: "Easy",
        for: from({ c: allCells })
          .in(({ c }) => ({ k: corners(c) }))
          .where(({ k }) => parityClue.at(k).ne(none)),
      },
      ({ c, k }) => ({
        conclude: from({ d: call<SetOf<"num">>("cand", c) })
          .where(({ d }) => d.mod(2).ne(parityClue.at(k)))
          .every(({ d }) => strike(c, d)),
        says: {
          terms: { at: c, parity: parityClue.at(k) },
          marks: { outline: from({ x: cells(k) }).set(({ x }) => x) },
          wordings: [
            {
              when: parityClue.at(k).eq(0),
              look: say`${outline("The E clue")} means all four numbers round it are even`,
            },
            {
              when: trueName,
              look: say`${outline("The O clue")} means all four numbers round it are odd`,
            },
          ],
        },
      }),
    ),
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    rule(
      {
        id: "pair",
        tier: "Normal",
        for: from({ c: allCells })
          .in(({ c }) => ({ k: corners(c) }))
          .let(({ c, k }) => ({ o: across(k, c) }))
          .where(({ k }) =>
            any(
              sumClue.at(k).ne(none),
              differenceClue.at(k).ne(none),
              sameClue.at(k).ne(none),
            ),
          ),
      },
      ({ c, k, o }) => ({
        conclude: from({ d: call<SetOf<"num">>("cand", c) })
          .where(({ d }) =>
            not(call<SetOf<"num">>("cand", o).some((e) => makes(k, d, e))),
          )
          .every(({ d }) => strike(c, d)),
        says: told(
          { at: c, sum: sumClue.at(k), difference: differenceClue.at(k) },
          ({ sum, difference }) => ({
            marks: { outline: setOf(c, o) },
            wordings: [
              {
                when: sumClue.at(k).ne(none),
                look: say`
                  Nothing open across ${outline(say`the ${numeral(sum)}+ clue`)} adds
                  with ${name<never>("struckOr")} to make ${numeral(sum)}
                `,
              },
              {
                when: differenceClue.at(k).ne(none),
                look: say`
                  Nothing open across ${outline(say`the ${numeral(difference)}− clue`)}
                  is ${numeral(difference)} away from ${name<never>("struckOr")}
                `,
              },
              {
                when: trueName,
                look: say`
                  Nothing open across ${outline("the = clue")} matches ${name<never>("struckOr")}
                `,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
