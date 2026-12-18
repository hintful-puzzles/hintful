import {
  adj4,
  adj8,
  cell,
  index,
  on_grid,
  range,
  x,
  y,
} from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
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
const free = define((c: Cell) =>
  all(call<"num">("kind", c).eq(0), call<"num">("crate", c).eq(0)),
);
const reach = define(
  (c: Cell): Bool =>
    any(
      call<"num">("man", c).eq(1),
      all(
        free(c),
        adj4(c).some((n) => reach(n)),
      ),
    ),
);
const takes = define((c: Cell) =>
  all(call<"num">("crate", c).eq(0), call<"num">("kind", c).ne(1)),
);
const cName = name<never>("c");
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "walking",
  help: {
    rules: "Bring the man to the last square.",
    controls:
      "A tap walks the man to a square he can reach. A key steps him, and pushes a crate he steps into; a drag pushes a crate a run of squares.",
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    kind: { domain: range(0, 2) },
    goal: { domain: setOf<"num">(0, 1), on: call<"num">("kind", cName).eq(0) },
    crate: { domain: setOf<"num">(0, 1), on: call<"num">("kind", cName).eq(0) },
    tag: { domain: range(0, 26), carried: true },
    man: {
      domain: range(0, 1),
      once: num(1),
      on: all(call<"num">("kind", cName).eq(0), call<"num">("crate", cName).eq(0)),
    },
  },
  freedom: { kind: "transition" },
  define: { free, reach, takes },
  moves: {
    step: rule(
      {
        for: from({ b: allCells })
          .where(({ b }) => call<"num">("man", b).eq(1))
          .in(({ b }) => ({ t: adj8(b) }))
          .where(({ b, t }) =>
            all(
              free(t),
              any(
                x(t).eq(x(b)),
                y(t).eq(y(b)),
                free(cell(x(t), y(b))),
                free(cell(x(b), y(t))),
              ),
            ),
          ),
      },
      ({ b, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: b })) }, () => ({ man: num(0) })),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ man: num(1) })),
        ],
      }),
    ),
    walk: rule(
      {
        for: from({ t: allCells }).where(({ t }) =>
          all(call<"num">("man", t).eq(0), reach(t)),
        ),
      },
      ({ t }) => ({
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) => call<"num">("man", c).eq(1)),
            },
            () => ({ man: num(0) }),
          ),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ man: num(1) })),
        ],
      }),
    ),
    push: rule(
      {
        for: from({ s: allCells })
          .where(({ s }) => reach(s))
          .in(({ s }) => ({ o: adj4(s) }))
          .where(({ s, o }) =>
            all(
              call<"num">("crate", o).eq(1),
              on_grid(num(2).times(x(o)).minus(x(s)), num(2).times(y(o)).minus(y(s))),
            ),
          )
          .let(({ s, o }) => ({
            t: cell(num(2).times(x(o)).minus(x(s)), num(2).times(y(o)).minus(y(s))),
          }))
          .where(({ t }) => takes(t)),
      },
      ({ o, t }) => ({
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) => call<"num">("man", c).eq(1)),
            },
            () => ({ man: num(0) }),
          ),
          rule({ for: from({}).let(() => ({ c: o })) }, () => ({
            man: num(1),
            crate: num(0),
            tag: num(0),
          })),
          rule(
            {
              for: from({})
                .let(() => ({ c: t }))
                .where(() => call<"num">("kind", t).eq(0)),
            },
            () => ({ crate: num(1), tag: call<"num">("tag", o) }),
          ),
          rule(
            {
              for: from({})
                .let(() => ({ c: t }))
                .where(() => call<"num">("kind", t).eq(2)),
            },
            () => ({ kind: num(0) }),
          ),
        ],
      }),
    ),
  },
  finish: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("man", c).eq(1))
      .every(({ c }) => index(c, allCells).eq(allCells.size.minus(1))),
  ],
  id: [
    {
      table: ["kind", "goal", "crate", "tag", "man"],
      rows: {
        s: [0, 0, 0, 0, 0],
        w: [1, 0, 0, 0, 0],
        p: [2, 0, 0, 0, 0],
        t: [0, 1, 0, 0, 0],
        g: [0, 0, 1, 0, 0],
        f: [0, 1, 1, 0, 0],
        u: [0, 0, 0, 0, 1],
        v: [0, 1, 0, 0, 1],
      },
      series: {
        letters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        layer: "tag",
        row: [0, 0, 1, 1, 0],
      },
    },
  ],
  play: {
    gestures: {
      walk: { tap: "t", does: "walk there" },
      step: {
        keys: "b",
        toward: "t",
        otherwise: { move: "push", keys: "s", toward: "o" },
      },
      push: { drag: "o", behind: "s" },
    },
    draw: [
      { cells: "kind", painters: ["floor", "wall", "pit"] },
      { cells: "goal", painters: ["floor", "target"] },
      { cells: "crate", painters: ["floor", "barrel"], letters: "tag" },
      { mover: "man", travel: "step" },
    ],
    boards: ["5x4"],
    noMistakes: "A walk can be taken back.",
  },
});
