import { adj4, range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import {
  all,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "lifting",
  help: { rules: "Leave one peg.", controls: "A peg hops over a peg beside it." },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: { grid: { domain: range(0, 1) } },
  freedom: { kind: "transition" },
  moves: {
    hop: rule(
      {
        for: from({ f: allCells })
          .where(({ f }) => call<"num">("grid", f).eq(1))
          .in(({ f }) => ({ o: adj4(f) }))
          .where(({ o }) => call<"num">("grid", o).eq(1))
          .in(({ o }) => ({ t: adj4(o) }))
          .where(({ f, t }) => all(t.ne(f), call<"num">("grid", t).eq(0))),
      },
      ({ f, o, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: f })) }, () => ({ grid: num(0) })),
          rule({ for: from({}).let(() => ({ c: o })) }, () => ({ grid: num(0) })),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ grid: num(1) })),
        ],
      }),
    ),
  },
  finish: [allCells.count((c) => call<"num">("grid", c).eq(1)).eq(1)],
  id: [{ values: "grid" }],
  play: {
    gestures: { hop: { carry: true, from: "f", to: "t", does: "hop it there" } },
    draw: [{ colors: "grid", bounds: "joined", empty: 0 }],
    boards: ["3x3", "4x4"],
    noMistakes: "A hop cannot be a mistake.",
  },
});
