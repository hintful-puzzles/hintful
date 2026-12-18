import {
  adj8,
  at,
  known,
  place,
  range,
  within,
} from "../../../../language/builtins.ts";
import {
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { has, outline, ring, say, shown } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
const stakes = parameter({ min: 0, max: 72 });
const nearClue = clue({
  at: "cell",
  value: range(0, 8),
  means: all(
    call<"num">("value", its.at).eq(2),
    adj8(its.at)
      .count((d) => call<"num">("value", d).eq(1))
      .eq(its.v),
  ),
  probed: {
    does: "dig it",
    opens: 2,
    floods: 0,
    trap: "mine",
    chords: "on a number with that many stakes round it, dig the rest round it",
    dug: {
      first: {
        look: say`no stake is laid on the first square you dig or beside it`,
        move: say`dig ${ring("this square")} to begin`,
      },
      dead: "you dug into {outline stake: a stake}",
    },
  },
});
const allCells = name<SetOf<"cell">>("cells");
const staked = define(allCells.count((c) => call<"num">("value", c).eq(1)));
const none = name<never>("none");

export default game({
  game: "digging",
  produces: "shading",
  sizes: { w, h, stakes },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { staked },
  rules: { count: staked.eq(stakes) },
  clues: { near: nearClue },
  freedom: { kind: "query" },
  play: {
    values: {
      1: { does: "stake it", key: "S", glyph: " ! ", paint: "flag" },
      2: { does: "dig it", key: "D", glyph: "   ", paint: "open" },
    },
    primary: 2,
    secondary: 1,
    blank: 1,
    status: "Stakes: {#1} / {stakes}",
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the number the step follows.",
    },
  },
  sizeLetters: ["w", "h"],
  settings: {
    stakes: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "stakes",
      name: "Stakes",
      doc: "How many stakes the field holds, leaving nine squares without one.",
      min: 0,
      max: 72,
      spare: 9,
      percent: "area",
      default: 3,
      words: "{n} stake{s}",
    },
  },
  deal: {
    answer: "stakes a square at random, round the first square dug",
    tier: "the one tier",
    sample: { pinned: { value: 1, from: "stakes", to: "stakes" }, rest: 2 },
  },
  id: [{ held: "bitmap", count: "stakes" }],
  unusedLetters: { "X#": "size", "Y#": "size" },
  tiers: ["Easy"],
  names: {
    full: "a number with all its stakes",
    rest: "a number with no more squares than it needs",
    beyond: "two numbers compared",
  },
  techniques: [
    rule(
      {
        id: "full",
        tier: "Easy",
        for: from({ k: clues(nearClue) })
          .let(({ k }) => ({ c: at(k) }))
          .where(({ c }) =>
            adj8(c)
              .count((d) => call<"num">("value", d).eq(1))
              .eq(nearClue.at(c)),
          ),
      },
      ({ c }) => ({
        conclude: from({ d: adj8(c) })
          .where(({ d }) => not(known(d)))
          .every(({ d }) => place(d, 2)),
        says: {
          terms: { c },
          marks: { outline: setOf(c) },
          look: say`${outline(c, say`the ${shown(c, "outlined")}`)} has its stakes`,
          move: say`${ring("the squares around it")} are clear`,
        },
      }),
    ),
    rule(
      {
        id: "rest",
        tier: "Easy",
        for: from({ k: clues(nearClue) })
          .let(({ k }) => ({ c: at(k) }))
          .where(({ c }) =>
            adj8(c)
              .count((d) => call<"num">("value", d).ne(2))
              .eq(nearClue.at(c)),
          ),
      },
      ({ c }) => ({
        conclude: from({ d: adj8(c) })
          .where(({ d }) => not(known(d)))
          .every(({ d }) => place(d, 1)),
        says: {
          terms: { c },
          marks: { outline: setOf(c) },
          look: say`
            ${outline(c, say`the ${shown(c, "outlined")}`)} has no squares to
            spare
          `,
          move: say`${ring("the squares around it")} are staked`,
        },
      }),
    ),
    rule(
      {
        id: "beyond",
        tier: "Easy",
        for: from({ k: clues(nearClue) })
          .let(({ k }) => ({ a: at(k) }))
          .in(({ a }) => ({ b: within(a, 2) }))
          .where(({ a, b }) => all(b.ne(a), nearClue.at(b).ne(none)))
          .let(({ a }) => ({ A: adj8(a).where((d) => not(known(d))) }))
          .let(({ b }) => ({ B: adj8(b).where((d) => not(known(d))) }))
          .let(({ a }) => ({
            need: nearClue
              .at(a)
              .minus(adj8(a).count((d) => call<"num">("value", d).eq(1))),
          }))
          .let(({ b }) => ({
            other: nearClue
              .at(b)
              .minus(adj8(b).count((d) => call<"num">("value", d).eq(1))),
          }))
          .let(({ A, B }) => ({ X: A.minus(B) }))
          .let(({ A, B }) => ({ Y: B.minus(A) }))
          .where(({ need, other, X, Y }) =>
            all(X.size.plus(Y.size).gt(0), need.minus(other).eq(X.size)),
          ),
      },
      ({ a, b, X, Y }) => ({
        conclude: all(
          X.every((d) => place(d, 1)),
          Y.every((d) => place(d, 2)),
        ),
        says: {
          terms: { a, b },
          marks: { outline: setOf(a, b) },
          look: say`
            ${outline(a, say`the ${shown(a, "outlined")}`)} and ${outline(b, say`the ${shown(b, "outlined")}`)}
            ${has(1, "differ by all the first has to itself", "share every square")}
          `,
          move: say`
            ${has(1, say`${ring(1, "its own squares")} are staked`)} ${has(2, say`${ring(2, "the other's own squares")} are clear`)}
          `,
          again: say`the two numbers differ by all that`,
        },
      }),
    ),
  ],
});
