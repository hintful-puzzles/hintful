import {
  cell,
  first,
  known,
  place,
  range,
  strike,
  x,
  y,
} from "../../../../language/builtins.ts";
import { define, game, its, parameter } from "../../../../language/game.ts";
import { outline, say } from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 6 });
const plain = parameter({ min: 0, max: 1 });
const mul = define((a: Num, b: Num) => cell(b.minus(1), a.minus(1)));
const left = define((c: Cell) => y(c).plus(1));
const right = define((c: Cell) => x(c).plus(1));
const domain = name<SetOf<"num">>("domain");
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");
const aName = name<never>("a");
const bName = name<never>("b");
const cName = name<never>("c");
const i = name<never>("i");

export default game({
  game: "grouping",
  produces: "latin",
  sizes: { w, plain },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  define: { mul, left, right },
  shape: [call<"bool">("latin", valueName, lines)],
  rules: {
    associative: from({ a: domain })
      .in(() => ({ b: domain }))
      .in(() => ({ c: domain }))
      .every(({ a, b, c }) =>
        call<"num">("value", mul(call<"num">("value", mul(a, b)), c)).eq(
          call<"num">("value", mul(a, call<"num">("value", mul(b, c)))),
        ),
      ),
  },
  breaches: {
    associative: [
      {
        at: mul(call<"num">("value", mul(aName, bName)), cName),
        says: "({a}{b}){c}",
        place: "above",
      },
      {
        at: mul(aName, call<"num">("value", mul(bName, cName))),
        says: "{a}({b}{c})",
        place: "below",
      },
    ],
  },
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    labels: { start: i.plus(1), glyph: true },
    leadingDiagonal: true,
    boards: ["4x4", "6x6", "5x5i"],
    boardTiers: {
      "4x4": ["Easy", "Easy"],
      "6x6": ["Easy", "Normal"],
      "5x5i": ["Normal", "Tricky"],
    },
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a group's table, from the shipped generators, its elements permuted",
    given:
      "every square's letter, then each hidden while the board still finishes; the identity's row and column kept where it is shown",
    tier: "one of the tiers",
    sample: {
      group: {
        hidden: "In order",
        tables: {
          3: [["BCA"]],
          4: [["BCDA"], ["BADC", "CDAB"]],
          5: [["BCDEA"]],
          6: [["CFEBAD", "BADCFE"], ["DCFEBA"]],
        },
      },
    },
    hide: { given: { keep: all(plain.eq(0), any(x(its.at).eq(0), y(its.at).eq(0))) } },
  },
  settings: {
    plain: {
      kind: "choice",
      gives: "size",
      after: "tier",
      choices: [
        { name: "E first", code: "", letters: "eabcdf" },
        {
          name: "In order",
          code: "i",
          letters: "abcdef",
          least: 4,
          tiers: ["Normal", "Tricky"],
        },
      ],
    },
  },
  id: [{ digits: "given", apart: "_" }],
  tiers: ["Easy", "Normal", "Tricky"],
  names: {
    dup: "a placed letter's row and column",
    regionsFull: "every other letter already placed",
    single: "the only letter left in a square",
    hiddenSingle: "the only square left for a letter",
    set: "letters already accounted for",
    associativity: "associativity",
    identityFill: "finding the identity",
    identityElim: "a letter that isn't the identity",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    rule(
      {
        id: "associativity",
        tier: "Normal",
        rung: "associativity",
        for: from({ a: domain })
          .in(() => ({ b: domain }))
          .let(({ a, b }) => ({ p: mul(a, b) }))
          .where(({ p }) => known(p))
          .in(() => ({ c: domain }))
          .let(({ b, c }) => ({ q: mul(b, c) }))
          .where(({ q }) => known(q))
          .let(({ p, c }) => ({ l: mul(call<"num">("value", p), c) }))
          .let(({ a, q }) => ({ r: mul(a, call<"num">("value", q)) }))
          .where(({ l, r }) => known(l).ne(known(r))),
      },
      ({ p, q, l, r }) => ({
        conclude: all(
          all(known(l), call<"num">("value", l).in(call<never>("cand", r))).implies(
            place(r, call<"num">("value", l)),
          ),
          all(known(r), call<"num">("value", r).in(call<never>("cand", l))).implies(
            place(l, call<"num">("value", r)),
          ),
        ),
        says: {
          marks: { outline: setOf(p, q) },
          look: say`
            the product must come out the same whichever pair of ${outline("these letters")}
            is multiplied first
          `,
        },
      }),
    ),
    rule(
      {
        id: "identity",
        tier: "Normal",
        rung: "identityFill",
        for: from({})
          .let(() => ({
            w0: first(
              allCells.where((c) =>
                all(
                  known(c),
                  any(
                    call<"num">("value", c).eq(left(c)),
                    call<"num">("value", c).eq(right(c)),
                  ),
                ),
              ),
            ),
          }))
          .where(({ w0 }) => w0.ne(none))
          .in(() => ({ e: domain }))
          .where(({ w0, e }) =>
            any(
              all(call<"num">("value", w0).eq(left(w0)), e.eq(right(w0))),
              all(call<"num">("value", w0).ne(left(w0)), e.eq(left(w0))),
            ),
          ),
      },
      ({ w0, e }) => ({
        conclude: from({ j: domain })
          .in(({ j }) => ({ c: setOf(mul(j, e), mul(e, j)) }))
          .where(({ c }) => not(known(c)))
          .every(({ j, c }) => all(j.in(call<never>("cand", c)), place(c, j))),
        says: {
          marks: { outline: setOf(w0) },
          look: say`
            ${outline("this square")} shows which letter leaves every other
            unchanged
          `,
        },
      }),
    ),
    rule(
      {
        id: "notIdentity",
        tier: "Tricky",
        rung: "identityElim",
        for: from({ a: domain })
          .let(({ a }) => ({
            o: from({ j: domain })
              .where(({ j }) =>
                any(
                  all(known(mul(j, a)), call<"num">("value", mul(j, a)).ne(j)),
                  all(known(mul(a, j)), call<"num">("value", mul(a, j)).ne(j)),
                ),
              )
              .min(({ j }) => j),
          }))
          .where(({ o }) => o.ne(none)),
      },
      ({ a, o }) => ({
        conclude: domain.every((j) =>
          all(strike(mul(j, a), j), any(j.eq(a), strike(mul(a, j), j))),
        ),
        says: {
          marks: { outline: setOf(mul(o, a), mul(a, o)).where((c) => known(c)) },
          look: say`
            a letter that changes ${outline("another")} cannot be the one that
            changes none
          `,
        },
      }),
    ),
    { use: "latin.set", tier: "Tricky", rung: "set" },
  ],
});
