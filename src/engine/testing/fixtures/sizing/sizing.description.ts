import { adj4, cells, known, place, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { outline, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 9 });
const nSize = parameter({ min: 1, max: 2 });
const open = define((L: Term<"line">) => cells(L).where((c) => not(known(c))));
const need = define((L: Term<"line">) =>
  nSize.minus(cells(L).count((c) => call<"num">("value", c).eq(1))),
);
const allCells = name<SetOf<"cell">>("cells");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "sizing",
  produces: "shading",
  sizes: { w, n: nSize },
  space: { grid: { w, h: w }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { open, need },
  shape: [
    lines.every((L) =>
      cells(L)
        .count((c) => call<"num">("value", c).eq(1))
        .eq(nSize),
    ),
    from({ c: allCells })
      .in(({ c }) => ({ x: adj4(c) }))
      .every(({ c, x }) =>
        not(all(call<"num">("value", c).eq(1), call<"num">("value", x).eq(1))),
      ),
  ],
  given: ["value"],
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    bounds: { area: { min: 9 }, tiers: { Normal: { area: { min: 16 } } } },
    boards: ["4x4", "5x5n2"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the shaded square the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer:
      "the shaded squares at random, as many to every row and column, none side by side",
    given: "every square's piece, then each hidden while the board still finishes",
    tier: "one of the tiers, the board finished at it and not at the tier below",
    sample: { lines: { value: 1, count: "n", apart: "adj4" }, rest: 2 },
    hide: "given",
  },
  settings: {
    n: {
      kind: "choice",
      gives: "size",
      letter: "n",
      choices: [
        { name: "One a line", rule: "One in each.", least: 1 },
        { name: "Two a line", rule: "Two in each.", least: 4 },
      ],
    },
  },
  id: [{ dots: "given", cases: [2, 1] }],
  unnamedTier: "Normal",
  tiers: ["Easy", "Normal"],
  names: {
    beside: "no two shaded squares side by side",
    full: "a line with all its shaded squares",
    room: "a line needing every open square",
  },
  techniques: [
    rule(
      {
        id: "beside",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .in(({ c }) => ({ x: adj4(c) }))
          .where(({ x }) => not(known(x))),
      },
      ({ c, x }) => ({
        conclude: place(x, 2),
        says: {
          marks: { outline: setOf(c) },
          look: say`no two shaded squares sit side by side`,
          move: say`
            ${ring("this square")}, beside ${outline("the outlined one")}, must
            be crossed out
          `,
        },
      }),
    ),
    rule(
      {
        id: "full",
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
            ${stripes(say`this ${name<never>("unit")}`)} already has all its
            shaded squares
          `,
          move: say`${ring("its open square", "its open squares")} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Normal",
        for: from({ L: lines })
          .let(({ L }) => ({ O: open(L) }))
          .where(({ L, O }) => all(O.size.gt(0), need(L).eq(O.size))),
      },
      ({ L, O }) => ({
        conclude: O.every((c) => place(c, 1)),
        says: {
          marks: { stripes: cells(L), reads: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} still needs every open
            square
          `,
          move: say`${ring("its open square", "its open squares")} must be shaded`,
        },
      }),
    ),
  ],
});
