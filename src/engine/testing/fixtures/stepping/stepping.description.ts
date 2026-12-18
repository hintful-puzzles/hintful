import { adj4, index, range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { marked, outline, say } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const back = parameter({ min: 1, max: 2 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "stepping",
  help: {
    rules: "Bring the piece to the last square, and keep it off the pits.",
    controls: "A step takes the piece to a square beside it.",
    callouts: [
      rule(
        { for: from({ c: allCells }).where(({ c }) => call<"num">("piece", c).eq(1)) },
        ({ c }) => ({
          marks: { outline: { end: setOf(c) } },
          says: say`the piece is on ${outline(marked("end"), "the last square")}`,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h, back },
  space: { grid: { w, h }, units: [] },
  position: {
    piece: { domain: range(0, 1), once: num(1) },
    pit: { domain: range(0, 1) },
  },
  freedom: { kind: "transition" },
  moves: {
    step: rule(
      {
        for: from({ a: allCells })
          .where(({ a }) => call<"num">("piece", a).eq(1))
          .in(({ a }) => ({ b: adj4(a) })),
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
      .every(({ c }) => index(c, allCells).eq(allCells.size.minus(back))),
  ],
  settings: {
    back: {
      kind: "number",
      gives: "size",
      letter: "b",
      kw: "back",
      name: "Back",
      doc: "Back.",
      min: 1,
      max: 2,
      default: 1,
    },
  },
  lose: [
    allCells.some((c) =>
      all(call<"num">("piece", c).eq(1), call<"num">("pit", c).eq(1)),
    ),
  ],
  id: [{ bits: "piece" }, { bits: "pit", before: "," }],
  play: {
    gestures: { step: { tap: "b", does: "step the piece there" } },
    draw: [{ pair: "piece", first: 1, glyphs: { 0: ".", 1: "@" } }],
    boards: ["3x2", "3x4"],
    default: "3x4",
    losses: "Falls",
    noMistakes: "A step can be taken back, unless it is onto a pit.",
  },
});
