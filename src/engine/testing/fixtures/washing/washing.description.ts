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

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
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
const shaded = define((k: Cell) => adj4(k).count((p) => call<"num">("value", p).eq(1)));
const beside = define((c: Cell) => adj4(c).some((x) => call<"num">("value", x).eq(1)));
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");

export default game({
  game: "washing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { shaded, beside },
  shape: [
    from({ c: allCells })
      .in(({ c }) => ({ x: adj4(c) }))
      .every(({ c, x }) =>
        not(all(call<"num">("value", c).eq(1), call<"num">("value", x).eq(1))),
      ),
  ],
  clues: { number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    plain: ["number"],
    wash: {
      when: beside(cName),
      pref: { kw: "show-washed-marks", name: "Draw crosses on washed squares" },
    },
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the shaded square or number the step reasons from.",
    },
  },
  deal: {
    answer: "shaded squares at random, none side by side",
    number: "some unshaded squares' counts",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.25, apart: "adj4" }, rest: 2 },
  },
  tiers: ["Easy"],
  names: {
    beside: "no two shaded squares side by side",
    met: "a number with all its shaded squares",
    short: "a number needing every open square beside it",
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
        id: "met",
        tier: "Easy",
        for: from({ k: allCells })
          .where(({ k }) => all(numberClue.at(k).ge(0), shaded(k).eq(numberClue.at(k))))
          .in(({ k }) => ({ x: adj4(k) }))
          .where(({ x }) => not(known(x))),
      },
      ({ k, x }) => ({
        conclude: place(x, 2),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this number")} already has all its shaded squares`,
          move: say`${ring("this square")} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "short",
        tier: "Easy",
        for: from({ k: allCells })
          .where(({ k }) => numberClue.at(k).ge(0))
          .let(({ k }) => ({ O: adj4(k).where((x) => not(known(x))) }))
          .where(({ k, O }) =>
            all(O.size.gt(0), numberClue.at(k).minus(shaded(k)).eq(O.size)),
          ),
      },
      ({ k, O }) => ({
        conclude: O.every((x) => place(x, 1)),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this number")} still needs every open square beside it`,
          move: say`
            ${ring("its open square", "its open squares")} must be ${name<never>("shaded")}
          `,
        },
      }),
    ),
  ],
});
