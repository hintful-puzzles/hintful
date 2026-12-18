import { adj4, cell, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const shades = parameter({ min: 1, max: 10 });
const limit = parameter({ min: 0 });
const spout = define(cell(w.minus(1), h.minus(1)));
const wet = define(
  (c: Cell): Bool =>
    any(
      c.eq(spout),
      all(
        call<"num">("tint", c).eq(call<"num">("tint", spout)),
        adj4(c).some((n) => wet(n)),
      ),
    ),
);
const allCells = name<SetOf<"cell">>("cells");
const even = define(
  allCells.every((c) => call<"num">("tint", c).eq(call<"num">("tint", spout))),
);
const gains = define(
  (k: Num, c: Cell): Bool =>
    all(
      call<"num">("tint", c).eq(k),
      not(wet(c)),
      adj4(c).some((n) => any(wet(n), gains(k, n))),
    ),
);
const integers = name<never>("integers");
const pours = name<"num">("pours");
const ringName = name<never>("ring");
const kName = name<never>("k");

export default game({
  game: "pouring",
  help: {
    rules: "Make the whole board one tint within the limit.",
    controls: "A press pours its square's tint on the bottom right square.",
  },
  produces: "position",
  sizes: { w, h, shades, limit },
  space: { grid: { w, h }, units: [] },
  position: {
    tint: { domain: range(0, shades.minus(1)) },
    pours: { domain: integers, over: "board", checked: range(0, limit.plus(1)) },
  },
  freedom: { kind: "transition" },
  define: { spout, wet, even, gains },
  moves: {
    pour: rule(
      {
        for: from({ k: range(0, shades.minus(1)) }).where(({ k }) =>
          k.ne(call<"num">("tint", spout)),
        ),
      },
      ({ k }) => ({
        when: not(even),
        set: [
          rule({ for: from({ c: allCells }).where(({ c }) => wet(c)) }, () => ({
            tint: k,
          })),
          { pours: pours.plus(1) },
        ],
      }),
    ),
  },
  finish: [even, pours.le(limit)],
  lose: [all(pours.ge(limit), not(even))],
  steps: {
    pour: told({ color: "number" }, ({ color }) => ({
      ring: "cell",
      marks: {},
      wordings: [
        { when: ringName.size.eq(0), move: say`pour ${color}` },
        {
          move: say`pour ${color}`,
          effect: say`
            it joins ${ring("the ringed square", "the ringed squares")} to the
            spout's
          `,
        },
      ],
    })),
  },
  settings: {
    shades: {
      kind: "number",
      gives: "size",
      letter: "c",
      kw: "shades",
      name: "Shades",
      doc: "How many tints the board is dealt.",
      min: 2,
      max: 10,
      default: 4,
      words: "{n} shades",
    },
    spare: {
      kind: "number",
      letter: "m",
      kw: "spare",
      name: "Spare pours",
      doc: "How many pours the limit allows beyond the planner's.",
      min: 0,
      default: 5,
      words: "{n} spare",
    },
  },
  deal: {
    start:
      "each square a tint at random, the limit the planner's pours and the spare ones",
    random: "tint",
    limit: { size: "limit", extra: "spare" },
  },
  id: [
    { values: "tint", digits: true },
    { number: "limit", before: "," },
    { blank: "pours" },
  ],
  play: {
    gestures: {
      pour: { tap: "k", of: "tint", does: "pour its tint on the bottom right square" },
    },
    draw: [{ colors: "tint", bounds: "unlike", from: spout }],
    boards: ["4x3c3m0", "8x8c4m2"],
    default: "8x8c4m2",
    noMistakes: "Any pour may be poured over.",
    limit: "limit",
    losses: "Spills",
    hintMarks: { ring: "the squares the pour joins to the spout's." },
  },
  hint: {
    planner: { looks: "pour", layer: "tint", from: spout, depth: 2 },
    say: [
      {
        step: "pour",
        ring: allCells.where((c) => gains(kName, c)),
        terms: { color: kName },
      },
    ],
  },
});
