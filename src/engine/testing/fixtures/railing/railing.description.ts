import {
  adj4,
  cell,
  first,
  index,
  on_grid,
  range,
  x,
  y,
} from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { marked, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 4 });
const h = parameter({ min: 4 });
const rails = parameter({ min: 0, max: 1 });
const allCells = name<SetOf<"cell">>("cells");
const load = define((a: Cell) =>
  allCells.where((c) => call<"num">("wagon", c).eq(call<"num">("wagon", a))),
);
const lead = define((a: Cell) =>
  all(
    call<"num">("wagon", a).ne(0),
    first(
      allCells.where((c) => call<"num">("wagon", c).eq(call<"num">("wagon", a))),
    ).eq(a),
  ),
);
const fits = define((k: Num, x: Num, y: Num) =>
  all(
    on_grid(x, y),
    any(call<"num">("wagon", cell(x, y)).eq(0), call<"num">("wagon", cell(x, y)).eq(k)),
  ),
);
const aName = name<never>("a");
const lands = name<never>("lands");

export default game({
  game: "railing",
  help: {
    rules: "Bring wagon 1 to the last square.",
    controls: "A push takes a wagon to a square beside it.",
  },
  produces: "position",
  sizes: { w, h, rails },
  space: { grid: { w, h }, units: [] },
  position: { wagon: { domain: range(0, w.times(h)) } },
  freedom: { kind: "transition" },
  settings: {
    limit: {
      kind: "number",
      letter: "m",
      kw: "limit",
      name: "Limit",
      doc: "The most journeys.",
      min: 1,
      max: 99,
      default: 99,
    },
    rails: {
      kind: "choice",
      gives: "size",
      choices: [
        { name: "Free", code: "", rule: "A wagon goes any way." },
        { name: "Railed", code: "r", rule: "A wagon goes one way and back." },
      ],
    },
  },
  define: { load, lead, fits },
  moves: {
    push: rule(
      {
        for: from({ a: allCells })
          .where(({ a }) => lead(a))
          .in(({ a }) => ({ n: adj4(a) })),
      },
      ({ a, n }) => ({
        when: all(
          any(
            rails.eq(0),
            all(call<"num">("wagon", a).eq(1), y(n).eq(y(a))),
            all(call<"num">("wagon", a).ne(1), x(n).eq(x(a))),
          ),
          from({ c: allCells })
            .where(({ c }) => call<"num">("wagon", c).eq(call<"num">("wagon", a)))
            .every(({ c }) =>
              fits(
                call<"num">("wagon", a),
                x(c).plus(x(n)).minus(x(a)),
                y(c).plus(y(n)).minus(y(a)),
              ),
            ),
        ),
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                call<"num">("wagon", c).eq(call<"num">("wagon", a)),
              ),
            },
            () => ({ wagon: num(0) }),
          ),
          rule(
            {
              for: from({ b: allCells })
                .where(({ b }) => call<"num">("wagon", b).eq(call<"num">("wagon", a)))
                .let(({ b }) => ({
                  c: cell(x(b).plus(x(n)).minus(x(a)), y(b).plus(y(n)).minus(y(a))),
                })),
            },
            () => ({ wagon: call<"num">("wagon", a) }),
          ),
        ],
      }),
    ),
  },
  finish: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("wagon", c).eq(1))
      .some(({ c }) => index(c, allCells).eq(allCells.size.minus(1))),
  ],
  steps: {
    go: {
      ring: "wagon",
      marks: { stripes: ["wagon"] },
      move: say`
        push ${ring("the ringed wagon")} to ${stripes(marked("wagon"), "the striped squares")}
      `,
      effect: say`that is on the way`,
    },
  },
  deal: {
    start: "wagons carved where they go any way, and scattered on rails",
    starts: {
      by: "rails",
      from: {
        Free: {
          carve: {
            main: setOf(cell(0, 0)),
            singles: allCells.where((c) => x(c).plus(y(c)).ne(0)),
            layers: {},
            limit: "limit",
          },
        },
        Railed: {
          scatter: {
            main: setOf(cell(0, h.minus(1))),
            open: allCells,
            crossed: allCells.where((c) => y(c).eq(h.minus(1))),
            shapes: ["##", "#"],
            fill: 0.6,
            least: 3,
            harder: "Free",
            layers: {},
            limit: "limit",
          },
        },
      },
    },
  },
  hint: {
    planner: { journeys: "push", budget: 20000 },
    say: [{ step: "go", ring: load(aName), marks: { stripes: { wagon: lands } } }],
  },
  id: [
    { pieces: "wagon", main: 1 },
    { number: "par", before: "," },
  ],
  play: {
    gestures: { push: { hold: "a", toward: "n" } },
    draw: [{ pieces: "wagon", main: 1 }],
    boards: ["4x4", "4x4r"],
    noMistakes: "A push can be taken back.",
    hintMarks: { ring: "the wagon to push.", stripes: "the squares it goes to." },
  },
});
