import { cell, cells, col, range, x, y } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { marked, ring, say } from "../../../../language/say.ts";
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
} from "../../../../language/term.ts";

const colors = parameter({ min: 1, max: 10 });
const capacity = parameter({ min: 1, max: 99 });
const spare = parameter({ min: 1, max: 3 });
const top = define((c: Cell) =>
  all(
    call<"num">("ball", c).ne(0),
    any(y(c).eq(0), call<"num">("ball", cell(x(c), y(c).minus(1))).eq(0)),
  ),
);
const h = name<"num">("h");
const slot = define((c: Cell) =>
  all(
    call<"num">("ball", c).eq(0),
    any(y(c).eq(h.minus(1)), call<"num">("ball", cell(x(c), y(c).plus(1))).ne(0)),
  ),
);
const pour = say`
  pour ${ring(marked("run"), "this ball")} into ${ring(marked("tube"), "the ringed slot")}
`;
const allCells = name<SetOf<"cell">>("cells");
const fName = name<never>("f");
const tName = name<never>("t");

export default game({
  game: "tubing",
  help: {
    rules: "Sort the balls into tubes.",
    controls: "Pour a tube's top balls into another.",
  },
  produces: "position",
  sizes: { colors, capacity, spare },
  space: { grid: { w: colors.plus(spare), h: capacity }, units: [] },
  position: { ball: { domain: range(0, colors) } },
  freedom: { kind: "transition" },
  define: { top, slot },
  moves: {
    pour: rule(
      {
        for: from({ f: allCells })
          .where(({ f }) => top(f))
          .in(() => ({ t: allCells }))
          .where(({ f, t }) =>
            all(
              slot(t),
              x(t).ne(x(f)),
              any(
                y(t).eq(h.minus(1)),
                call<"num">("ball", cell(x(t), y(t).plus(1))).eq(
                  call<"num">("ball", f),
                ),
              ),
            ),
          ),
      },
      ({ f, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: f })) }, () => ({ ball: num(0) })),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({
            ball: call<"num">("ball", f),
          })),
        ],
      }),
    ),
  },
  finish: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("ball", c).ne(0))
      .every(({ c }) =>
        cells(col(c)).every((d) => call<"num">("ball", d).eq(call<"num">("ball", c))),
      ),
  ],
  steps: { plain: { ring: ["run", "tube"], terms: {}, move: pour } },
  settings: {
    colors: {
      kind: "number",
      gives: "size",
      letter: "",
      kw: "colors",
      name: "Colors",
      doc: "How many colors the balls come in.",
      min: 1,
      max: 10,
      default: 7,
      words: "{n} colors",
      crowded: { with: "spare", by: "capacity", what: "balls", most: { 1: 48, 3: 30 } },
    },
    capacity: {
      kind: "number",
      gives: "size",
      letter: "h",
      kw: "tube-size",
      name: "Balls per tube",
      doc: "How many balls a tube holds.",
      min: 1,
      max: 99,
      default: 4,
    },
    spare: {
      kind: "number",
      gives: "size",
      letter: "e",
      kw: "spare",
      name: "Empty tubes",
      doc: "How many tubes start empty.",
      min: 1,
      max: 3,
      default: 2,
    },
  },
  id: [{ tubes: "ball", letters: "abcdefghij", break: "," }],
  deal: { tubes: "ball" },
  play: {
    gestures: {
      pour: { carry: true, from: "f", to: "t", target: "col", does: "pour it there" },
    },
    draw: [{ tubes: "ball" }],
    boards: ["4h4e2", "7h4e2", "5h4e1"],
    noMistakes: "A pour cannot be a mistake.",
    hintMarks: { ring: "the ball to pour and the slot it lands in." },
  },
  hint: {
    planner: { reaches: "pour", from: "f", to: "t", budget: 400000 },
    say: [
      { step: "plain", ring: { run: setOf(fName), tube: setOf(tName) }, terms: {} },
    ],
  },
});
