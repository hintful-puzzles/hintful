import {
  adj4,
  edge,
  known,
  nth,
  place,
  range,
  through,
} from "../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { broke, marked, outline, ring, say, when } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  told,
  withPlace,
} from "../../language/term.ts";

const w = parameter({ min: 4, max: 100 });
const h = parameter({ min: 4, max: 100 });
const wallClue = clue({
  at: "edge",
  value: range(1, 1),
  means: call<"num">("value", its.at).eq(2),
});
const lines = define((c: Cell) =>
  adj4(c).count((y) => call<"num">("value", edge(c, y)).eq(1)),
);
const allEdges = name<SetOf<"edge">>("edges");
const pieceDef = define((c: Cell) =>
  through(
    c,
    allEdges.where((e) => call<"num">("value", e).eq(1)),
  ),
);
const live = define((a: Cell, b: Cell) =>
  all(
    not(known(edge(a, b))),
    lines(a).lt(2),
    lines(b).lt(2),
    any(b.notIn(pieceDef(a)), pieceDef(a).size.eq(w.times(h))),
  ),
);
const ways = define((c: Cell) => adj4(c).where((y) => live(c, y)));
const stuck = define((t: Cell) =>
  all(lines(t).lt(2), lines(t).plus(ways(t).size).lt(2)),
);
const shortNear = define((a: Cell, b: Cell, d: Cell) =>
  from({ t: pieceDef(a) })
    .where(({ t }) => any(t.eq(a), t.eq(b), t.eq(d), lines(t).lt(2)))
    .some(({ t }) =>
      any(
        stuck(t),
        adj4(t).some((s) => stuck(s)),
      ),
    ),
);
const closes = define((i: Cell, j: Cell, _c: Cell) =>
  all(j.in(pieceDef(i)), pieceDef(i).size.plus(1).lt(w.times(h))),
);
const bothBreak = define((c: Cell, i: Cell, j: Cell) =>
  any(
    closes(i, j, c),
    withPlace(edge(c, i), 1, withPlace(edge(c, j), 1, shortNear(c, i, j))),
  ),
);
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "skeleton",
  help: {
    rules: `You have a grid of squares with walls between some of them. Draw one loop
that runs from square to square through the middles of the squares, never
diagonally, passes through every square once, and never crosses a wall. So
every square takes two lines, one in and one out, and the loop may close only
once it has passed through every square.

Every puzzle has exactly one solution, and none needs a guess.`,
    controls: `Drag from square to square to draw a line along the edges you pass. To
change your mind mid-stroke, draw back along its end: the squares you
retrace are taken back. Brushing any other part of the stroke does
nothing, and it carries on once you return to where it reached. Undo takes
a stroke back. A drag along a line you
have drawn and on past its end carries that line on, and a drag that runs
only along lines you have drawn takes them up. A line stops where it would
give a square more than two lines, or at a wall or an edge you have crossed
out. You can also click near the edge between two squares to draw or remove a
line there.

Right-click an edge to cross it out, to mark that you are sure no line goes
there, and keep the button down and drag to cross out every edge you pass.
Right-click it again to clear the cross. You never need to cross anything out
to finish.

The keyboard can also be used. The arrow keys move a cursor. Press Enter to
start a line, move the cursor along the way you want it, and press Enter
again to draw it; Space, Escape, Backspace or Delete abandons it instead.
Holding Ctrl while pressing an arrow key draws or removes the line in that
direction and moves along it, holding Ctrl and Shift together does the same
without moving, and holding Shift alone crosses out or clears the edge in
that direction.

A line turns red when it closes a loop that leaves some squares out.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons only
from the walls and the lines and crosses you have drawn, so it carries on
from wherever you are, as long as none of those is wrong; if one is, it asks
you to fix the highlighted mistakes first.

${hintMarks}

An edge beside a square that already has its two lines can never take
another, and neither can an edge whose line would close a loop that leaves
some squares out. The hint counts these as closed without asking you to cross
them out, as it does a wall, and most steps are then one rule at work: a
square with only as many open edges left as it still needs lines takes a line
on each of them.

On Normal boards a step sometimes looks at what a line would do, drawing it
thin. A square with no line and three open edges left takes lines on two of
them, and takes the third if lines on the other two would break the board:
leave a square a dead end or cut off, or close a loop too soon.`,
    callouts: [
      rule({ for: from({ c: allCells }) }, ({ c }) => ({
        marks: { outline: { square: setOf(c) } },
        says: say`
          ${outline(marked("square"), "a square")} has two lines, one in and
          one out, as every square of the one loop does
        `,
      })),
    ],
  },
  produces: "lines",
  sizes: { w, h },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 2) } },
  define: { lines, piece: pieceDef, live, ways, shortNear, bothBreak },
  breaks: {
    closes: {
      when: closes,
      terms: { circuit: pieceDef(name<never>("i")).plus(setOf(name<never>("c"))) },
      look: say`make a loop of ${outline(marked("circuit"), "the outlined squares")}`,
    },
    stuck: {
      when: stuck,
      terms: {
        sq: name<never>("t"),
        dead: lines(name<never>("t"))
          .plus(ways(name<never>("t")).size)
          .gt(0),
      },
      look: when(
        name<never>("dead"),
        say`leave ${outline(marked("sq"), "the outlined square")} a dead end`,
        say`cut off ${outline(marked("sq"), "the outlined square")}`,
      ),
    },
  },
  shape: [allCells.every((c) => lines(c).eq(2))],
  rules: {
    loop: from({})
      .let(() => ({ R: allEdges.where((e) => call<"num">("value", e).eq(1)) }))
      .in(() => ({ a: allCells }))
      .in(() => ({ b: allCells }))
      .every(({ R, a, b }) => b.in(through(a, R))),
  },
  clues: { wall: wallClue },
  freedom: { kind: "fill" },
  deal: {
    answer:
      "a loop through every square, its 2 × 2 blocks joined along a random spanning tree",
    wall: "every edge off the loop, then walls taken away in a random order while the ladder still finishes the board at the tier",
    tier: "one of the tiers",
  },
  tiers: ["Easy", "Normal"],
  names: {
    forced: "a square with no edge to spare",
    pairBreaks: "two lines breaking the board",
  },
  techniques: [
    rule(
      {
        id: "forced",
        tier: "Easy",
        for: from({ c: allCells })
          .let(({ c }) => ({ n: num(2).minus(lines(c)) }))
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ n, U }) => any(n.lt(0), all(n.gt(0), U.size.le(n)))),
      },
      ({ c, n, U }) => ({
        conclude: all(
          n.ge(0),
          U.size.eq(n),
          U.every((y) => place(edge(c, y), 1)),
        ),
        says: told({ c, need: n, multi: { supplied: "several" } }, ({ multi }) => ({
          marks: { outline: setOf(c), reads: setOf(c).plus(adj4(c)) },
          wordings: [
            {
              when: n.eq(2),
              look: say`
                ${outline(c, "the outlined square")} has only two edges left for its
                two lines
              `,
              move: say`
                ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
              `,
            },
            {
              look: say`
                ${outline(c, "the outlined square")} has only one edge left for its
                second line
              `,
              move: say`
                ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "pairBreaks",
        tier: "Normal",
        for: from({ c: allCells })
          .where(({ c }) => lines(c).eq(0))
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ U }) => U.size.eq(3))
          .in(({ U }) => ({ k: U }))
          .let(({ U, k }) => ({ I: U.minus(setOf(k)) }))
          .let(({ I }) => ({ i: nth(I, 0) }))
          .let(({ I }) => ({ j: nth(I, 1) }))
          .where(({ c, k, i, j }) =>
            all(
              not(known(edge(c, k))),
              not(known(edge(c, i))),
              not(known(edge(c, j))),
              bothBreak(c, i, j),
            ),
          ),
      },
      ({ c, k, i, j }) => ({
        conclude: place(edge(c, k), 1),
        says: told(
          { c, first: edge(c, i), second: edge(c, j), tried: { supplied: "elements" } },
          ({ tried }) => ({
            marks: { reads: setOf(c).plus(setOf(i)).plus(setOf(j)) },
            look: say`lines on both ${outline(tried, "outlined edges")} would ${broke}`,
            move: say`${ring("this edge", "these edges")} must be a line`,
          }),
        ),
      }),
    ),
  ],
});
