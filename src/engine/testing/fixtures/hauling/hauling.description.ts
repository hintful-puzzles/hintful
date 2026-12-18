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
import {
  marked,
  outline,
  plural,
  ring,
  say,
  stripes,
} from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const allCells = name<SetOf<"cell">>("cells");
const load = define((a: Cell) =>
  allCells.where((c) => call<"num">("crate", c).eq(call<"num">("crate", a))),
);
const lead = define((a: Cell) =>
  all(
    call<"num">("crate", a).ne(0),
    first(
      allCells.where((c) => call<"num">("crate", c).eq(call<"num">("crate", a))),
    ).eq(a),
  ),
);
const fits = define((k: Num, x: Num, y: Num) =>
  all(
    on_grid(x, y),
    call<"num">("wall", cell(x, y)).eq(0),
    any(call<"num">("crate", cell(x, y)).eq(0), call<"num">("crate", cell(x, y)).eq(k)),
  ),
);
const aName = name<never>("a");
const leftName = name<never>("left");
const lands = name<never>("lands");
const onwardName = name<never>("onward");
const waits = name<never>("waits");

export default game({
  game: "hauling",
  help: {
    rules: "Bring crate 1 to the last square.",
    controls: "A haul takes a crate to a square beside it.",
    callouts: [
      rule(
        {
          for: from({}).let(() => ({
            a: allCells.the((c) => index(c, allCells).eq(allCells.size.minus(1))),
          })),
        },
        ({ a }) => ({
          marks: { outline: { end: setOf(a) } },
          says: say`crate 1 is on ${outline(marked("end"), "the last square")}`,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    wall: { domain: setOf<"num">(0, 1) },
    crate: { domain: range(0, w.times(h)) },
  },
  freedom: { kind: "transition" },
  settings: {
    limit: {
      kind: "number",
      letter: "m",
      kw: "limit",
      name: "Limit",
      doc: "The most journeys, or a negative number for any.",
      min: 1,
      default: 99,
      none: { letter: "u", words: "no limit" },
    },
  },
  define: { load, lead, fits },
  moves: {
    haul: rule(
      {
        for: from({ a: allCells })
          .where(({ a }) => lead(a))
          .in(({ a }) => ({ n: adj4(a) })),
      },
      ({ a, n }) => ({
        when: from({ c: allCells })
          .where(({ c }) => call<"num">("crate", c).eq(call<"num">("crate", a)))
          .every(({ c }) =>
            fits(
              call<"num">("crate", a),
              x(c).plus(x(n)).minus(x(a)),
              y(c).plus(y(n)).minus(y(a)),
            ),
          ),
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                call<"num">("crate", c).eq(call<"num">("crate", a)),
              ),
            },
            () => ({ crate: num(0) }),
          ),
          rule(
            {
              for: from({ b: allCells })
                .where(({ b }) => call<"num">("crate", b).eq(call<"num">("crate", a)))
                .let(({ b }) => ({
                  c: cell(x(b).plus(x(n)).minus(x(a)), y(b).plus(y(n)).minus(y(a))),
                })),
            },
            () => ({ crate: call<"num">("crate", a) }),
          ),
        ],
      }),
    ),
  },
  finish: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("crate", c).eq(1))
      .some(({ c }) => index(c, allCells).eq(allCells.size.minus(1))),
  ],
  steps: {
    first: told({ left: "number" }, ({ left }) => ({
      ring: "crate",
      marks: { stripes: ["crate"] },
      move: say`
        haul ${ring("crate 1")} to ${stripes(marked("crate"), "the striped squares")}
      `,
      effect: say`that leaves ${plural(left, "1 journey", say`${left} journeys`)}`,
    })),
    onward: {
      ring: "crate",
      marks: { stripes: ["crate"] },
      move: say`
        haul ${ring("the ringed crate")} to ${stripes(marked("crate"), "the striped squares")}
      `,
      effect: say`it goes on later`,
    },
    room: {
      ring: "crate",
      marks: { outline: ["crate"], stripes: ["crate"] },
      move: say`
        haul ${ring("the ringed crate")} to ${stripes(marked("crate"), "the striped squares")}
      `,
      effect: say`that makes room for ${outline(marked("crate"), "the outlined crate")}`,
    },
  },
  deal: {
    start: "crates taken away and joined while crate 1 can still be hauled out",
    carve: {
      main: setOf(cell(0, 0)),
      singles: allCells.where((c) =>
        all(x(c).plus(y(c)).ne(0), not(all(x(c).eq(1), y(c).eq(h.minus(1))))),
      ),
      layers: { wall: setOf(cell(1, h.minus(1))) },
      limit: "limit",
    },
  },
  hint: {
    planner: { journeys: "haul", budget: 20000 },
    say: [
      {
        step: "first",
        when: call<"num">("crate", aName).eq(1),
        ring: load(aName),
        terms: { left: leftName },
        marks: { stripes: { crate: lands } },
      },
      {
        step: "onward",
        when: onwardName,
        ring: load(aName),
        marks: { stripes: { crate: lands } },
      },
      {
        step: "room",
        ring: load(aName),
        marks: { outline: { crate: load(waits) }, stripes: { crate: lands } },
      },
    ],
  },
  id: [
    { pieces: "crate", main: 1, wall: "wall" },
    { number: "par", before: ",", optional: true },
  ],
  play: {
    gestures: { haul: { hold: "a", toward: "n" } },
    draw: [{ pieces: "crate", main: 1, wall: "wall" }],
    boards: ["4x3", "4x4"],
    noMistakes: "A haul can be taken back.",
    hintMarks: {
      ring: "the crate to haul.",
      outline: "the crate it makes room for.",
      stripes: "the squares it goes to.",
    },
  },
});
