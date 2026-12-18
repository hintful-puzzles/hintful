import { adj4, at, edge, known, range, v } from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue as clueOf,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { count } from "../../../../language/kinds.ts";
import { outline, plural, say, type Words } from "../../../../language/say.ts";
import {
  type Cell,
  call,
  from,
  name,
  not,
  type SetOf,
  setOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
const round = define((c: Cell) => adj4(c).map((y) => edge(c, y)));
const numberClue: ClueKind<"cell"> = clueOf({
  at: "cell",
  value: range(0, 4),
  means: round(its.at)
    .count((e) => call<"num">("value", e).eq(1))
    .eq(its.v),
});
const lines = define((c: Cell) => round(c).count((e) => call<"num">("value", e).eq(1)));
const open = define((S: Term<SetOf<"edge">>) => S.where((e) => not(known(e))));
const clueGroup = () => from({ q: clues(numberClue) }).let(({ q }) => ({ a: at(q) }));

export default game({
  game: "lacing",
  produces: "lines",
  sizes: { w, h },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 2) } },
  define: { round, lines, open },
  clues: { number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "cross it out", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    boards: ["4x4"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the number the step reasons from.",
    },
  },
  deal: {
    answer: "each edge a line at even odds",
    number: "every square's, then each hidden while the board still finishes",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.5 }, rest: 2 },
    hide: "number",
  },
  id: [{ digits: "number" }],
  tiers: ["Easy"],
  names: { numberCount: "a number's count of lines" },
  techniques: [
    count.both({
      as: "numberCount",
      tier: "Easy",
      group: clueGroup(),
      with: ({ q, a }) => ({
        set: adj4(a).map((y) => edge(a, y)),
        need: v(q).minus(lines(a)),
        rest: 2,
        fill: 1,
        zero: v(q).eq(0),
        mark: (words: Words) => outline(words),
        marks: { outline: setOf(a) },
        unit: say`this ${name<never>("clue")}`,
        has: plural(
          name<never>("clue"),
          "its line",
          say`all ${name<never>("clue")} of its lines`,
        ),
        items: plural(name<never>("n"), "line", "lines"),
        slots: say`open ${plural(name<never>("n"), "edge", "edges")}`,
        restWord: "can't be a line",
        fillWord: "must be a line",
      }),
      says: ({ q, n }) => ({ terms: { placed: n.lt(v(q)), clue: v(q) } }),
    }),
  ],
});
