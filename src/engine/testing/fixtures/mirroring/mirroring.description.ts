import { adj4, known, place, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  type Cell,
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
const numberClue = clue({
  at: "cell",
  value: range(0, 4),
  means: all(
    call<"num">("value", its.at).eq(2),
    adj4(its.at)
      .count((p) => call<"num">("value", p).eq(1))
      .eq(its.v),
  ),
});
const givenClue = clue({
  at: "cell",
  value: range(1, 2),
  means: call<"num">("value", its.at).eq(its.v),
});
const shaded = define((k: Cell) => adj4(k).count((p) => call<"num">("value", p).eq(1)));
const open = define((k: Cell) => adj4(k).where((p) => not(known(p))));
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "mirroring",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { shaded, open },
  shape: [
    from({ c: allCells })
      .in(({ c }) => ({ x: adj4(c) }))
      .every(({ c, x }) =>
        not(all(call<"num">("value", c).eq(1), call<"num">("value", x).eq(1))),
      ),
  ],
  clues: { number: numberClue, given: givenClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    dealt: "given",
    boards: ["5x5"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the number or shaded square the step reasons from.",
    },
  },
  deal: {
    answer: "shaded squares at random, none side by side",
    number:
      "on every unshaded square, then as many hidden as the board still finishes, each with its partner under a half turn",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.25, apart: "adj4" }, rest: 2 },
    hide: "number",
    symmetric: "halfTurn",
    given: "none; only a game ID gives a square",
    never: "given",
    thorough: "aggressive",
  },
  settings: {
    aggressive: {
      kind: "flag",
      letter: "h",
      written: "off",
      onBelow: 7,
      kw: "aggressive-generation",
      name: "Aggressive generation",
      doc: "Try hiding each number, not only those the solver never read.",
      words: { on: "slower generation", off: "faster generation" },
    },
  },
  id: [{ numbers: "number" }, { dots: "given", cases: [2, 1], before: "," }],
  tiers: ["Easy"],
  names: {
    numbered: "a number on an unshaded square",
    beside: "no two shaded squares side by side",
    met: "a number with all its shaded squares",
    room: "a number needing every open square beside it",
  },
  techniques: [
    rule(
      {
        id: "numbered",
        tier: "Easy",
        for: from({ k: allCells }).where(({ k }) =>
          all(numberClue.at(k).ge(0), not(known(k))),
        ),
      },
      ({ k }) => ({
        conclude: place(k, 2),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this number")} is on an unshaded square`,
          move: say`${ring("its square")} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "beside",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .in(({ c }) => ({ x: open(c) })),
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
        id: "met",
        tier: "Easy",
        for: from({ k: allCells })
          .where(({ k }) => all(numberClue.at(k).ge(0), shaded(k).eq(numberClue.at(k))))
          .let(({ k }) => ({ O: open(k) }))
          .where(({ O }) => O.size.gt(0)),
      },
      ({ k, O }) => ({
        conclude: O.every((x) => place(x, 2)),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this number")} already has all its shaded squares`,
          move: say`${ring("its open square", "its open squares")} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Easy",
        for: from({ k: allCells })
          .where(({ k }) => numberClue.at(k).ge(0))
          .let(({ k }) => ({ O: open(k) }))
          .where(({ k, O }) =>
            all(O.size.gt(0), numberClue.at(k).minus(shaded(k)).eq(O.size)),
          ),
      },
      ({ k, O }) => ({
        conclude: O.every((x) => place(x, 1)),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this number")} needs every open square beside it`,
          move: say`${ring("its open square", "its open squares")} must be shaded`,
        },
      }),
    ),
  ],
});
