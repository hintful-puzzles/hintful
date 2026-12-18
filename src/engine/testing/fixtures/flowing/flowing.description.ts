import {
  adj4,
  edge,
  end1,
  end2,
  known,
  place,
  range,
  step,
  through,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
const runs = define((x: Cell, y: Cell) =>
  any(
    all(x.eq(end1(edge(x, y))), call<"num">("value", edge(x, y)).eq(1)),
    all(x.eq(end2(edge(x, y))), call<"num">("value", edge(x, y)).eq(3)),
  ),
);
const nextClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(0, 4),
  means: adj4(its.at).every((y) =>
    runs(its.at, y).eq(all(its.v.ne(0), step(its.at, its.v).eq(y))),
  ),
});
const names = define(
  (x: Cell, y: Cell): Bool => all(nextClue.at(x).ne(0), step(x, nextClue.at(x)).eq(y)),
);
const allEdges = name<SetOf<"edge">>("edges");
const none = name<never>("none");
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "flowing",
  produces: "lines",
  sizes: { w, h },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 3) } },
  define: { runs, names },
  shape: [
    allCells.every((c) =>
      adj4(c)
        .count((y) => runs(y, c))
        .le(1),
    ),
  ],
  rules: {
    noLoop: from({ e: allEdges })
      .where(({ e }) => call<"num">("value", e).ne(2))
      .every(({ e }) =>
        end2(e).notIn(
          through(
            end1(e),
            allEdges.where((x) => all(call<"num">("value", x).ne(2), x.ne(e))),
          ),
        ),
      ),
  },
  clues: { next: nextClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "cross it out", key: "X", paint: "cross" },
      3: { does: "draw a line the other way", key: "B", paint: "line" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    lines: { takes: num(2) },
    trace: { back: 3 },
    plain: ["next"],
    boards: ["2x2"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the square the step reasons from.",
    },
  },
  deal: {
    answer: "each edge at random, kept where the lines make chains",
    next: "every square's",
    tier: "the one tier",
    sample: { uniform: true },
  },
  id: [{ cells: "next" }],
  tiers: ["Easy"],
  names: { pointed: "a square's arrow" },
  techniques: [
    rule(
      {
        id: "pointed",
        tier: "Easy",
        for: from({ e: allEdges })
          .where(({ e }) => not(known(e)))
          .let(({ e }) => ({ a: end1(e) }))
          .let(({ e }) => ({ b: end2(e) }))
          .where(({ a, b }) => all(nextClue.at(a).ne(none), nextClue.at(b).ne(none))),
      },
      ({ e, a, b }) => ({
        conclude: all(
          names(a, b).implies(place(e, 1)),
          names(b, a).implies(place(e, 3)),
          any(names(a, b), names(b, a), place(e, 2)),
        ),
        says: {
          terms: { e },
          marks: { outline: setOf(end1(e), end2(e)) },
          look: say`
            ${outline("these squares'")} arrows say what ${ring("this edge", "these edges")}
            holds
          `,
          move: say`set it`,
        },
      }),
    ),
  ],
});
