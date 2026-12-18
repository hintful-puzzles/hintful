import {
  at,
  known,
  nth,
  place,
  range,
  sight,
  strike,
  v as vOf,
} from "../../../../language/builtins.ts";
import { clue, clues, game, its, parameter } from "../../../../language/game.ts";
import { marked, noun, outline, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  any,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 9 });
const flankClue = clue({
  at: "slot",
  value: range(3, num(2).times(w).minus(1)),
  means: call<"num">("value", nth(sight(its.at), 0))
    .plus(call<"num">("value", nth(sight(its.at), 1)))
    .eq(its.v),
});
const kName = name<never>("k");
const nearName = name<never>("near");
const trueName = name<"bool">("true");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "flanking",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, slots: true, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  clues: { flank: flankClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    done: { flank: "clue" },
    hintNotes: "implicit",
    boards: ["4x4", "5x5"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the clue the step reads, beside the grid.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's number, then each hidden while the board still finishes",
    flank:
      "every sum, then above Easy each hidden, once no more squares can be, while the board still finishes",
    tier: "one of the tiers",
    sample: { latin: true },
    hide: { given: { first: true }, flank: { from: "Normal" } },
  },
  id: [
    { numbers: "flank", between: "/" },
    { digits: "given", apart: "_", before: "," },
  ],
  tiers: ["Easy", "Normal"],
  names: {
    dup: "a placed number's row and column",
    single: "the only number left in a square",
    regionsFull: "every other number already placed",
    hiddenSingle: "the only square left for a number",
    flank: "a sum beside the grid",
    flankTight: "a sum only one pair makes",
    rest: "the rest of a sum",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    rule(
      {
        id: "rest",
        tier: "Easy",
        for: from({})
          .let(() => ({
            P: clues(flankClue).where((k) =>
              all(known(nth(sight(at(k)), 0)), not(known(nth(sight(at(k)), 1)))),
            ),
          }))
          .where(({ P }) => P.size.gt(0)),
      },
      ({ P }) => ({
        conclude: from({ k: P })
          .let(({ k }) => ({ L: sight(at(k)) }))
          .let(({ L }) => ({ near: call<"num">("value", nth(L, 0)) }))
          .every(({ k, L, near }) => place(nth(L, 1), vOf(k).minus(near))),
        says: {
          terms: {},
          marks: {},
          fact: {
            terms: {
              s: at(kName),
              v: vOf(kName),
              near: nearName,
              n: vOf(kName).minus(nearName),
            },
            look: say`
              ${outline(marked("s"), say`Clue ${name<never>("v")}`)} already has ${name<never>("near")}
              in the ${noun} nearest it
            `,
            follows: say`the next ${noun} holds the rest of the sum`,
            move: say`${ring()} must be ${name<never>("n")}`,
            again: say`
              ${outline(marked("s"), say`clue ${name<never>("v")}`)} less the ${name<never>("near")}
              nearest it
            `,
          },
        },
      }),
    ),
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    rule(
      {
        id: "flank",
        tier: "Normal",
        rung: ["flankTight", "flank"],
        for: from({ k: clues(flankClue) })
          .let(({ k }) => ({ s: at(k) }))
          .let(({ k }) => ({ v: vOf(k) }))
          .let(({ s }) => ({ L: sight(s) })),
      },
      ({ s, v, L }) => ({
        conclude: from({ c: setOf(nth(L, 0), nth(L, 1)) })
          .let(({ c }) => ({ o: setOf(nth(L, 0), nth(L, 1)).the((q) => q.ne(c)) }))
          .in(({ c }) => ({ d: call<SetOf<"num">>("cand", c) }))
          .where(({ o, d }) =>
            not(
              call<SetOf<"num">>("cand", o).some((e) => all(e.ne(d), d.plus(e).eq(v))),
            ),
          )
          .every(({ c, d }) => strike(c, d)),
        says: {
          terms: { s, v, L },
          shown: "value",
          marks: {},
          arms: {
            flankTight: {
              when: any(v.eq(3), v.eq(num(2).times(w).minus(1))),
              look: say`
                Only one pair of numbers sums to ${v} for ${outline(s, "this clue")},
                and it holds no ${name<never>("struck")}, so none can stand in ${ring(say`these ${name<never>("nouns")}`)}
                of ${stripes(L, "its line")}
              `,
            },
            flank: {
              when: trueName,
              look: say`
                No two numbers that sum to ${v} for ${outline(s, "this clue")} put ${name<never>("struckOr")}
                in ${ring(say`these ${name<never>("nouns")}`)} of ${stripes(L, "its line")}
              `,
            },
          },
        },
      }),
    ),
  ],
});
