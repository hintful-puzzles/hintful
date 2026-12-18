import { index, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import {
  all,
  type Cell,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const colors = parameter({ min: 1, max: 9 });
const sub = parameter({ min: 1, max: 2 });
const same = define((s: Cell, c: Cell) =>
  call<"num">("tile", c).eq(call<"num">("tile", s)),
);
const allCells = name<SetOf<"cell">>("cells");
const gain = define((s: Cell) =>
  setOf(0, allCells.count((c) => same(s, c)).minus(sub)).max((v) => v),
);
const stuck = define(
  all(
    allCells.some((c) => call<"num">("tile", c).ne(0)),
    from({ s: allCells })
      .where(({ s }) => call<"num">("tile", s).ne(0))
      .every(({ s }) =>
        from({ d: allCells })
          .where(({ d }) => d.ne(s))
          .every(({ d }) => call<"num">("tile", d).ne(call<"num">("tile", s))),
      ),
  ),
);
const integers = name<never>("integers");
const score = name<"num">("score");

export default game({
  game: "scoring",
  help: {
    rules: "Take every square off the board.",
    controls: "A press selects a color's squares, and a second takes them.",
  },
  produces: "position",
  sizes: { w, h, colors, sub },
  space: { grid: { w, h }, units: [] },
  position: {
    tile: { domain: range(0, colors) },
    score: { domain: integers, over: "board", checked: range(0, 0) },
  },
  freedom: { kind: "transition" },
  define: { same, gain, stuck },
  moves: {
    take: rule(
      {
        for: from({ s: allCells }).where(({ s }) =>
          all(
            call<"num">("tile", s).ne(0),
            from({ d: allCells })
              .where(({ d }) => d.ne(s))
              .some(({ d }) => same(s, d)),
            from({ c: allCells })
              .where(({ c }) => same(s, c))
              .every(({ c }) => index(c, allCells).ge(index(s, allCells))),
          ),
        ),
      },
      ({ s }) => ({
        set: [
          rule({ for: from({ c: allCells }).where(({ c }) => same(s, c)) }, () => ({
            tile: num(0),
          })),
          { score: score.plus(gain(s).times(gain(s))) },
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("tile", c).eq(0))],
  lose: [stuck],
  settings: {
    colors: {
      kind: "number",
      gives: "size",
      letter: "c",
      kw: "no-of-colors",
      name: "No. of colors",
      doc: "How many colors the squares come in.",
      min: 3,
      max: 9,
      default: 3,
      words: "{n} colors",
    },
    sub: {
      kind: "choice",
      gives: "size",
      letter: "s",
      kw: "scoring-system",
      name: "Scoring system",
      doc: "How many points taking a square scores.",
      choices: [{ name: "(n-1)²", words: "alt. scoring" }, { name: "(n-2)²" }],
      default: 1,
    },
  },
  unusedLetters: { r: "size" },
  id: [{ values: "tile", least: 1 }, { blank: "score" }],
  play: {
    gestures: { take: { tap: "s", selects: "same", does: "take them" } },
    wrap: true,
    draw: [{ colors: "tile", bounds: "joined", empty: 0 }],
    bounds: { area: { min: 2 } },
    boards: ["5x5c3s2", "10x15c4s2"],
    noMistakes: "The colors may be taken in any order.",
    score: "score",
    losses: "Stuck",
  },
});
