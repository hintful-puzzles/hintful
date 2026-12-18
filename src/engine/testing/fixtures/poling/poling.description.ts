import { cells, known, place, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { outline, plural, ring, say } from "../../../../language/say.ts";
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
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 8 });
const h = parameter({ min: 2, max: 8 });
const others = define((c: Cell) =>
  cells(call<"region tile">("tile", c)).where((p) => p.ne(c)),
);
const allCells = name<SetOf<"cell">>("cells");
const dealt = name<never>("dealt");
const d = name<never>("d");

export default game({
  game: "poling",
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, regions: { tile: dealt }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 3) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, 3)" } },
  define: { others },
  shape: [
    allCells.every((c) => cells(call<"region tile">("tile", c)).size.le(2)),
    from({ c: allCells })
      .where(({ c }) => cells(call<"region tile">("tile", c)).size.eq(1))
      .every(({ c }) => call<"num">("value", c).eq(2)),
    from({ c: allCells })
      .in(({ c }) => ({ p: others(c) }))
      .every(({ c, p }) =>
        call<"num">("value", p).eq(num(4).minus(call<"num">("value", c))),
      ),
  ],
  given: ["value"],
  freedom: { kind: "fill" },
  play: {
    numbers: {
      pictures: {
        paint: { 1: "plus", 2: "neutral", 3: "minus" },
        names: { 1: "plus", 2: "neutral", 3: "minus" },
      },
    },
    click: {
      primary: [1, 3],
      secondary: [2],
      strike: { button: "secondary", value: 2, glyph: "?" },
    },
    whole: { part: "tile", others: num(4).minus(d) },
    boards: ["4x4", "5x3"],
    hintMarks: {
      ring: "the square to fill.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
    },
  },
  deal: {
    tiles: "a random tiling, a square left alone where the area is odd",
    answer: "a tenth of the squares 2s, then a 1 wherever one fits, else a 3",
    given: "every square's piece, then each hidden while the board still finishes",
    tier: "the one tier",
    divide: { partition: "tile", dominoes: true },
    sample: {
      build: {
        value: 2,
        count: from({ x: range(0, 10) })
          .where(({ x }) =>
            all(num(10).times(x).le(w.times(h)), any(w.times(h).le(100), x.le(5))),
          )
          .max(({ x }) => x),
        prefer: [1, 3, 2],
      },
    },
    hide: "given",
  },
  id: [{ pairs: "tile" }, { numbers: "given", before: ",", hidden: "." }],
  tiers: ["Easy"],
  names: {
    pair: "the other end of a domino",
    single: "the only value left in a square",
    regionsFull: "every other value ruled out",
  },
  steps: {
    clean: { ring: "cell", move: say`any value its domino's other end rules out` },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`Nothing rules a value out of ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "is", "are")} left for ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`its domino's other end` },
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other value is ruled out of ${ring()}`,
      move: say`it can only be ${n}`,
    })),
  },
  techniques: [
    rule(
      {
        id: "pair",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => known(c))
          .in(({ c }) => ({ p: others(c) }))
          .where(({ p }) => not(known(p))),
      },
      ({ c, p }) => ({
        conclude: place(p, num(4).minus(call<"num">("value", c))),
        says: told({ n: call<"num">("value", c) }, ({ n }) => ({
          marks: { outline: setOf(c) },
          look: say`${outline("The other end")} of ${ring()}'s domino holds ${n}`,
        })),
      }),
    ),
  ],
});
