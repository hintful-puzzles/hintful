import { abs, adj4, cell, index, range, x, y } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, ring, say } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const dist = define((a: Cell, b: Cell) =>
  abs(x(a).minus(x(b))).plus(abs(y(a).minus(y(b)))),
);
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");
const gName = name<never>("g");
const tName = name<never>("t");
const goalName = name<never>("goal");
const home = name<never>("home");
const stays = name<never>("stays");

export default game({
  game: "fifteen",
  catalog: {
    name: "Fifteen",
    aliases: ["15 Puzzle", "Sliding puzzle"],
    description: "Sliding block puzzle",
    objective: "Slide the tiles around to arrange them into order.",
    collection: "original",
    family: "rearranging",
    similar: "(classic sliding tile puzzle)",
  },
  help: {
    rules: `Slide the tiles around the box until they appear in numerical order
from the top left, with the hole in the bottom right corner.`,
    controls: `${controls}

A tile anywhere in the hole's row or column can be clicked: it slides
along with every tile between it and the hole.`,
    hints: `**Hint** shows the next slide rather than simply making it. Nothing in
Fifteen is forced by logic, so the hint plans a way to finish from
wherever you are and tells you what each slide is for.

${hintMarks}

The plan puts the tiles home one at a time, and each step opens by
naming the tile it is working on — *"Working on tile 3:"* — which stays
the same until that tile is home, even while other tiles are moving. The
rest says what this slide does: slides the tile *into place*, slides it
*closer*, or slides it *back a step*, leaving the hole between it and its
home (the hole sometimes has to go round it, which takes it further away
for a while); or, for another tile,
slides that one *into place* again or *out of the way*.

Follow it or go your own way: when you make a different slide, the next
hint plans again from there.`,
    callouts: [
      rule(
        {
          for: from({})
            .let(() => ({ a: cell(0, 0) }))
            .let(() => ({ b: cell(w.minus(1), h.minus(1)) })),
        },
        ({ a, b }) => ({
          marks: { outline: { first: setOf(a), hole: setOf(b) } },
          says: say`
            the numbers run in order, row by row, from ${outline(marked("first"), "the top left")},
            and ${outline(marked("hole"), "the hole")} is in the bottom right
            corner
          `,
        }),
      ),
    ],
  },
  produces: "tiles in order",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: { value: { domain: range(0, w.times(h).minus(1)), arranged: num(1) } },
  freedom: { kind: "transition" },
  define: { dist },
  moves: {
    slide: rule(
      {
        for: from({ g: allCells })
          .where(({ g }) => call<"num">("value", g).eq(0))
          .in(() => ({ t: allCells }))
          .where(({ g, t }) => all(t.ne(g), any(x(t).eq(x(g)), y(t).eq(y(g))))),
      },
      ({ g, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ value: num(0) })),
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                all(c.ne(t), dist(g, c).plus(dist(c, t)).eq(dist(g, t))),
              ),
            },
            ({ c }) => ({
              value: call<"num">(
                "value",
                adj4(c).the((d) => dist(d, t).lt(dist(c, t))),
              ),
            }),
          ),
        ],
      }),
    ),
  },
  finish: [
    allCells.every((c) =>
      call<"num">("value", c).eq(index(c, allCells).plus(1).mod(allCells.size)),
    ),
  ],
  deadEnds: {
    parity: from({ g: allCells })
      .where(({ g }) => call<"num">("value", g).eq(0))
      .some(({ g }) =>
        from({ a: allCells })
          .in(() => ({ b: allCells }))
          .where(({ a, b }) =>
            all(
              index(a, allCells).lt(index(b, allCells)),
              call<"num">("value", a).gt(call<"num">("value", b)),
            ),
          )
          .count()
          .plus(w.minus(1).minus(x(g)))
          .plus(h.minus(1).minus(y(g)))
          .mod(2)
          .ne(allCells.size.minus(1).mod(2)),
      ),
  },
  steps: {
    goalHome: told({ goal: "number" }, ({ goal }) => ({
      ring: "tile",
      aim: ring(say`tile ${goal}`),
      move: say`slide it into place`,
    })),
    goalCloser: told({ goal: "number" }, ({ goal }) => ({
      ring: "tile",
      aim: ring(say`tile ${goal}`),
      move: say`slide it closer`,
    })),
    goalReposition: told({ goal: "number" }, ({ goal }) => ({
      ring: "tile",
      aim: ring(say`tile ${goal}`),
      move: say`slide it back a step, leaving the hole between it and its home`,
    })),
    tileHome: told({ goal: "number", tile: "number" }, ({ goal, tile }) => ({
      ring: "tile",
      aim: say`tile ${goal}`,
      move: say`slide ${ring(say`tile ${tile}`)} into place`,
    })),
    outOfWay: told({ goal: "number", tile: "number" }, ({ goal, tile }) => ({
      ring: "tile",
      aim: say`tile ${goal}`,
      move: say`slide ${ring(say`tile ${tile}`)} out of the way`,
    })),
  },
  deal: {
    start: "a random arrangement the slides can finish",
    arrange: {
      layer: "value",
      mend: "parity",
      swap: call<"num">("value", cName).ne(0),
    },
  },
  id: [{ list: "value" }],
  play: {
    gestures: {
      slide: {
        tap: "t",
        does: "slide its tile towards the hole",
        arrows: {
          beside: "g",
          does: "slide the tile next to the hole in the direction of the arrow",
        },
      },
    },
    weighs: { slide: dist(gName, tName) },
    draw: [{ tiles: "value", hole: 0, sort: "tile" }],
    boards: ["3x3", "4x4", "4x5", "5x5", "5x6"],
    default: "4x4",
    noMistakes:
      "Every arrangement of the tiles is a step on the way to the answer, so no move can be wrong, only longer.",
    hintMarks: { ring: "the tile to slide." },
  },
  hint: {
    planner: { homing: "slide", layer: "value", hole: "g", to: "t" },
    say: [
      {
        step: "goalHome",
        when: all(call<"num">("value", tName).eq(goalName), gName.eq(home)),
        ring: setOf(tName),
        terms: { goal: goalName },
      },
      {
        step: "goalCloser",
        when: all(
          call<"num">("value", tName).eq(goalName),
          dist(gName, home).lt(dist(tName, home)),
        ),
        ring: setOf(tName),
        terms: { goal: goalName },
      },
      {
        step: "goalReposition",
        when: call<"num">("value", tName).eq(goalName),
        ring: setOf(tName),
        terms: { goal: goalName },
      },
      {
        step: "tileHome",
        when: all(
          call<"num">("value", tName).eq(index(gName, allCells).plus(1)),
          stays,
        ),
        ring: setOf(tName),
        terms: { goal: goalName, tile: call<"num">("value", tName) },
      },
      {
        step: "outOfWay",
        ring: setOf(tName),
        terms: { goal: goalName, tile: call<"num">("value", tName) },
      },
    ],
  },
});
