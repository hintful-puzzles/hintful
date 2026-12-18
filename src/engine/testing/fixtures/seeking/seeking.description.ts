import { cells, known, place, range } from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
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

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
const stones = define((L: Term<"line">) =>
  cells(L).count((c) => call<"num">("value", c).eq(1)),
);
const countClue: ClueKind<"line"> = clue({
  at: "line",
  value: range(0, cells(its.at).size),
  complete: true,
  means: stones(its.at).eq(its.v),
});
const open = define((L: Term<"line">) => cells(L).where((c) => not(known(c))));
const need = define((L: Term<"line">): Term<"num"> => countClue.at(L).minus(stones(L)));
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "seeking",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { stones, open, need },
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "put a stone", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a third of the squares hold a stone, at random",
    count: "every row's and column's count",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.35 }, rest: 2 },
  },
  id: [{ numbers: "count" }, { held: "places", before: "," }],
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
            ${stripes(say`this ${name<never>("unit")}`)}'s stones already make
            its number
          `,
          move: say`${ring("its open square", "its open squares")} must be empty`,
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
          move: say`${ring("its open square", "its open squares")} must hold one`,
        },
      }),
    ),
  ],
});
