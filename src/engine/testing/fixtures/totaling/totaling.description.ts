import { adj4, known, place, range } from "../../../../language/builtins.ts";
import { clue, clues, define, game, parameter } from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  type Num,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 6 });
const h = parameter({ min: 2, max: 6 });
const allCells = name<SetOf<"cell">>("cells");
const kName = name<never>("k");
const totalClue = clue({
  at: "board",
  fields: { item: { value: range(1, 2) }, many: { value: range(0, allCells.size) } },
  means: allCells
    .count((c) => call<"num">("value", c).eq(call<"num">("item", kName)))
    .eq(call<"num">("many", kName)),
});
const counted = define((d: Num) =>
  clues(totalClue).some((k) => call<"num">("item", k).eq(d)),
);
const holds = define((d: Num) =>
  from({ k: clues(totalClue) })
    .where(({ k }) => call<"num">("item", k).eq(d))
    .sum(({ k }) => call<"num">("many", k)),
);
const left = define((d: Num) =>
  holds(d).minus(allCells.count((c) => all(known(c), call<"num">("value", c).eq(d)))),
);
const open = define(allCells.where((c) => not(known(c))));

export default game({
  game: "totaling",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { counted, holds, left, open },
  given: ["value"],
  shape: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("value", c).eq(1))
      .every(({ c }) => adj4(c).every((p) => call<"num">("value", p).ne(1))),
    from({ k: clues(totalClue) })
      .in(() => ({ j: clues(totalClue) }))
      .where(({ k, j }) => j.ne(k))
      .every(({ k, j }) => call<"num">("item", j).ne(call<"num">("item", k))),
  ],
  clues: { total: totalClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "put a block in it", key: "B", glyph: " 1 ", paint: "block" },
      2: { does: "put a disc in it", key: "D", glyph: " 0 ", paint: "disc" },
    },
    primary: 1,
    secondary: 2,
    counts: { total: "item" },
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the block the step reasons from.",
    },
  },
  deal: {
    answer:
      "built a square at a time: a random value on a random empty square, then every square the ladder decides from them",
    given: "every square's value, then each hidden while the board still finishes",
    total: "every count",
    tier: "the one tier",
    sample: { build: true },
    hide: "given",
  },
  id: [{ numbers: "total" }, { digits: "given", before: "," }],
  tiers: ["Easy"],
  names: {
    beside: "a block's neighbors",
    used: "a count used up",
    room: "a count with just enough room",
  },
  techniques: [
    rule(
      {
        id: "beside",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => all(known(c), call<"num">("value", c).eq(1)))
          .in(({ c }) => ({ x: adj4(c) }))
          .where(({ x }) => not(known(x))),
      },
      ({ c, x }) => ({
        conclude: place(x, 2),
        says: {
          marks: { outline: setOf(c) },
          look: say`no two blocks stand side by side`,
          move: say`
            ${ring("this square")}, beside ${outline("the outlined block")}, must
            hold a disc
          `,
        },
      }),
    ),
    rule(
      {
        id: "used",
        tier: "Easy",
        for: from({ d: range(1, 2) })
          .let(() => ({ O: open }))
          .where(({ d, O }) => all(O.size.gt(0), counted(d), left(d).eq(0))),
      },
      ({ d, O }) => ({
        conclude: O.every((c) => place(c, num(3).minus(d))),
        says: {
          terms: { d },
          marks: {},
          look: say`every ${d} the board holds is placed`,
          move: say`${ring("the open square", "the open squares")} must hold the other`,
        },
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Easy",
        for: from({ d: range(1, 2) })
          .let(() => ({ O: open }))
          .where(({ d, O }) => all(O.size.gt(0), counted(d), left(d).eq(O.size))),
      },
      ({ d, O }) => ({
        conclude: O.every((c) => place(c, d)),
        says: {
          terms: { d },
          marks: {},
          look: say`the board has room for every ${d} left only in its open squares`,
          move: say`${ring("the open square", "the open squares")} must each hold a ${d}`,
        },
      }),
    ),
  ],
});
