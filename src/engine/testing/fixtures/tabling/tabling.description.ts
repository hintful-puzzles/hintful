import { adj4, index, range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { call, from, name, num, rule, type SetOf } from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "tabling",
  help: {
    rules: "Bring the piece to the last square.",
    controls: "A step takes the piece to a square beside it.",
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    ground: { domain: range(0, 2) },
    flag: { domain: range(0, 1) },
    tag: { domain: range(0, 3) },
    piece: { domain: range(0, 1), once: num(1) },
  },
  freedom: { kind: "transition" },
  moves: {
    step: rule(
      {
        for: from({ a: allCells })
          .where(({ a }) => call<"num">("piece", a).eq(1))
          .in(({ a }) => ({ b: adj4(a) }))
          .where(({ b }) => call<"num">("ground", b).eq(0)),
      },
      ({ a, b }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: a })) }, () => ({ piece: num(0) })),
          rule({ for: from({}).let(() => ({ c: b })) }, () => ({ piece: num(1) })),
        ],
      }),
    ),
  },
  finish: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("piece", c).eq(1))
      .every(({ c }) => index(c, allCells).eq(allCells.size.minus(1))),
  ],
  id: [
    {
      table: ["ground", "flag", "tag", "piece"],
      rows: {
        s: [0, 0, 0, 0],
        w: [1, 0, 0, 0],
        p: [2, 0, 0, 0],
        f: [0, 1, 0, 0],
        u: [0, 0, 0, 1],
        v: [0, 1, 0, 1],
      },
      series: { letters: "ABC", layer: "tag", row: [0, 1, 1, 0] },
    },
  ],
  play: {
    gestures: { step: { tap: "b", does: "step the piece there" } },
    draw: [{ pair: "piece", first: 1, glyphs: { 0: ".", 1: "@" } }],
    boards: ["3x2", "3x4"],
    default: "3x4",
    noMistakes: "A step can be taken back.",
  },
});
