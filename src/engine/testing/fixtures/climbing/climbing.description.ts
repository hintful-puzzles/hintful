import { adj4, known, place, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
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

const w = parameter({ min: 2, max: 12 });
const h = parameter({ min: 2, max: 12 });
const dotClue = clue({
  at: "cell",
  value: range(1, 2),
  means: all(
    call<"num">("value", its.at).eq(its.v),
    adj4(its.at)
      .count((m) => call<"num">("value", m).eq(its.v))
      .eq(1),
  ),
});
const none = name<never>("none");
const dot = define((c: Cell) => setOf(c).count((k) => dotClue.at(k).ne(none)));
const same = define((c: Cell) =>
  adj4(c).count((m) => call<"num">("value", m).eq(call<"num">("value", c))),
);
const open = define((c: Cell) => adj4(c).where((m) => not(known(m))));
const room = define((c: Cell, d: Num) =>
  adj4(c).count((m) => any(not(known(m)), call<"num">("value", m).eq(d))),
);
const allCells = name<SetOf<"cell">>("cells");
const domain = name<SetOf<"num">>("domain");

export default game({
  game: "climbing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { dot, same, open, room },
  clues: { dot: dotClue },
  shape: [
    from({ c: allCells })
      .where(({ c }) => dotClue.at(c).eq(none))
      .every(({ c }) =>
        adj4(c)
          .count((m) => call<"num">("value", m).eq(call<"num">("value", c)))
          .ge(2),
      ),
  ],
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "put a block in it", key: "1", glyph: " 1 ", paint: "block" },
      2: { does: "put a disc in it", key: "2", glyph: " 2 ", paint: "disc" },
    },
    primary: 1,
    secondary: 2,
    dealt: "dot",
    boards: ["5x5"],
    hintMarks: {
      ring: "the square the step fills.",
      outline: "the tile the step reasons from.",
    },
  },
  deal: {
    answer:
      "a piece on each square at random, a square breaking a rule turned to the other until none is left; after a board the deal refused, the squares the ladder decided on it are kept and the rest drawn",
    dot: "on every square beside exactly one of its own, then two alike side by side both taken off",
    tier: "one of the tiers, the board finished at it and not at the tier below; one the tier below finishes has a square turned, and is drawn again",
    sample: {
      scatter: { value: 1, share: 0.5, each: true },
      rest: 2,
      mend: true,
      climb: true,
    },
    unpair: "dot",
  },
  id: [{ dots: "dot", cases: [2, 1] }],
  tiers: ["Easy", "Unreasonable"],
  names: {
    dotHas: "a dot that has its one",
    lastRoom: "a tile needing every open square beside it",
    alone: "a square that could not touch two of a piece",
  },
  techniques: [
    rule(
      {
        id: "dotHas",
        tier: "Easy",
        for: from({ k: allCells })
          .where(({ k }) =>
            all(
              dotClue.at(k).ne(none),
              adj4(k)
                .count((m) => call<"num">("value", m).eq(dotClue.at(k)))
                .ge(1),
            ),
          )
          .let(({ k }) => ({ O: open(k) }))
          .where(({ O }) => O.size.gt(0)),
      },
      ({ k, O }) => ({
        conclude: O.every((x) => place(x, num(3).minus(dotClue.at(k)))),
        says: {
          marks: { outline: setOf(k) },
          look: say`${outline("this dot")} already touches its one of its piece`,
          move: say`
            ${ring("its open square", "its open squares")} must hold the other
            piece
          `,
        },
      }),
    ),
    rule(
      {
        id: "lastRoom",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => known(c))
          .let(({ c }) => ({ O: open(c) }))
          .where(({ c, O }) =>
            all(O.size.gt(0), num(2).minus(dot(c)).minus(same(c)).eq(O.size)),
          ),
      },
      ({ c, O }) => ({
        conclude: O.every((x) => place(x, call<"num">("value", c))),
        says: {
          marks: { outline: setOf(c) },
          look: say`${outline("this tile")} needs every open square beside it`,
          move: say`${ring("its open square", "its open squares")} must hold its piece`,
        },
      }),
    ),
    rule(
      {
        id: "alone",
        tier: "Easy",
        for: from({ x: allCells })
          .where(({ x }) => all(not(known(x)), dotClue.at(x).eq(none)))
          .in(() => ({ d: domain }))
          .where(({ x, d }) => room(x, d).lt(2)),
      },
      ({ x, d }) => ({
        conclude: place(x, num(3).minus(d)),
        says: {
          marks: { outline: setOf(x) },
          look: say`${ring("this square")} could never touch two of the one piece`,
          move: say`it must hold the other`,
        },
      }),
    ),
  ],
});
