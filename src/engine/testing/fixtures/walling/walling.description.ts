import { adj4, known, place, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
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
const wallClue = clue({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).eq(3),
});
const numberClue = clue({
  at: "cell",
  value: range(0, 4),
  means: all(
    call<"num">("value", its.at).eq(3),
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
const floor = define((c: Cell) => all(wallClue.at(c).lt(0), numberClue.at(c).lt(0)));
const shaded = define((k: Cell) => adj4(k).count((p) => call<"num">("value", p).eq(1)));
const open = define((k: Cell) => adj4(k).where((p) => all(floor(p), not(known(p)))));
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");

export default game({
  game: "walling",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 3).where((d) =>
        any(all(d.eq(3), not(floor(cName))), all(d.lt(3), floor(cName))),
      ),
    },
  },
  define: { floor, shaded, open },
  shape: [
    from({ c: allCells })
      .in(({ c }) => ({ x: adj4(c) }))
      .every(({ c, x }) =>
        not(all(call<"num">("value", c).eq(1), call<"num">("value", x).eq(1))),
      ),
  ],
  clues: { wall: wallClue, number: numberClue, given: givenClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    given: { 3: { glyph: "[#]", paint: "wall" } },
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
    answer:
      "walls at the share and symmetry asked, then shaded squares at random, none side by side",
    wall: "on each wall that shows no number",
    number:
      "on each wall, then as many hidden as the board still finishes, each leaving its wall",
    given: "every square's piece, then as many hidden as the board still finishes",
    tier: "the one tier",
    sample: {
      first: { value: 3, share: "walls", symmetry: "symmetry" },
      scatter: { value: 1, share: 0.15, each: true },
      rest: 2,
    },
    hide: ["number", "given"],
  },
  settings: {
    walls: {
      kind: "number",
      letter: "b",
      kw: "percentage-of-walls",
      name: "%age of walls",
      min: 5,
      max: 100,
      default: 20,
      words: "{n}% walls",
      doc: "Roughly what share of the grid is walls.",
    },
    symmetry: {
      kind: "choice",
      letter: "s",
      kw: "symmetry",
      name: "Symmetry",
      default: 2,
      doc: "How the walls are arranged.",
      choices: [
        { name: "None", words: "no symmetry", symmetry: "none" },
        { name: "2-way mirror", symmetry: "mirrorTopBottom" },
        { name: "2-way rotational", symmetry: "halfTurn" },
        { name: "4-way mirror", symmetry: "mirrorBothWays" },
        { name: "4-way rotational", symmetry: "quarterTurn", bounds: { square: true } },
      ],
    },
  },
  id: [
    { digits: "number", codes: { B: "wall 0" } },
    { dots: "given", cases: [2, 1] },
  ],
  tiers: ["Easy"],
  names: {
    beside: "no two shaded squares side by side",
    met: "a number with all its shaded squares",
    room: "a number needing every open square beside it",
  },
  techniques: [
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
