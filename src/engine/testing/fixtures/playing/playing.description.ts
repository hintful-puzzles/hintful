import { cells, known, place, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const countClue = clue({
  at: "line",
  value: range(0, cells(its.at).size),
  complete: true,
  means: cells(its.at)
    .count((c) => call<"num">("value", c).eq(1))
    .eq(its.v),
});
const open = define((L: Term<"line">) => cells(L).where((c) => not(known(c))));
const need = define((L: Term<"line">) =>
  countClue.at(L).minus(cells(L).count((c) => call<"num">("value", c).eq(1))),
);
const lines = name<SetOf<"line">>("lines");
const i = name<never>("i");

export default game({
  game: "playing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { open, need },
  given: ["value"],
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    straight: true,
    erase: "B",
    wrap: true,
    sweepWith: "secondary",
    covers: {
      value: 1,
      pref: { kw: "show-hidden", name: "Show what a shaded square hides" },
    },
    labels: { start: i.plus(1) },
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "half of the squares shaded, at random",
    given: "every square's piece, then each hidden while the board still finishes",
    count: "every row's and column's count",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.5 }, rest: 2 },
    hide: "given",
  },
  tiers: ["Easy"],
  names: {
    lineMet: "a line already at its number",
    lineFull: "a line needing every open square",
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
          move: say`
            ${ring("its open square", "its open squares")} must be ${name<never>("shaded")}
          `,
        },
      }),
    ),
  ],
});
