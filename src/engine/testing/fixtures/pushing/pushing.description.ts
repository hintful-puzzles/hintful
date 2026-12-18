import { adj4, cell, on_grid, range, x, y } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { hintMarks } from "../../../../language/help.ts";
import { marked, outline, ring, say, stripes, when } from "../../../../language/say.ts";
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
const trap = name<never>("trap");
const oName = name<never>("o");
const tName = name<never>("t");
const wayName = name<never>("way");
const ownName = name<never>("own");
const victim = name<never>("victim");
const rival = name<never>("rival");
const onlyThese = name<never>("onlyThese");
const verdict = name<never>("verdict");
const alsoThese = name<never>("alsoThese");
const goods = name<never>("goods");
const none = name<never>("none");
const run = name<never>("run");
const shuts = name<never>("shuts");

export default game({
  game: "pushing",
  help: {
    rules: "Push every crate onto a goal.",
    controls:
      "A tap walks the man to a square he can reach. A key steps him, and pushes a crate he steps into; a drag pushes a crate a run of squares.",
    hints: `**Hint** shows the next push of a line of pushes that finishes.

${hintMarks}`,
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    kind: { domain: range(0, 3) },
    goal: { domain: setOf<"num">(0, 1), on: call<"num">("kind", cName).eq(0) },
    crate: { domain: setOf<"num">(0, 1), on: call<"num">("kind", cName).eq(0) },
    man: {
      domain: range(0, 1),
      once: num(1),
      on: all(call<"num">("kind", cName).eq(0), call<"num">("crate", cName).eq(0)),
    },
  },
  freedom: { kind: "transition" },
  define: { free, reach, takes },
  moves: {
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
          })),
          rule(
            {
              for: from({})
                .let(() => ({ c: t }))
                .where(() => call<"num">("kind", t).eq(0)),
            },
            () => ({ crate: num(1) }),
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
    any(
      allCells.every((c) =>
        any(call<"num">("crate", c).eq(0), call<"num">("goal", c).eq(1)),
      ),
      allCells.every((c) =>
        all(
          call<"num">("kind", c).lt(2),
          any(call<"num">("goal", c).eq(0), call<"num">("crate", c).eq(1)),
        ),
      ),
    ),
  ],
  steps: {
    trap: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"], own: "flag" },
      marks: { outline: ["victim"], stripes: ["push"] },
      look: say`
        ${stripes(marked("push"), "the striped push")} would leave ${when(
          name<never>("own"),
          "it",
          outline(marked("victim"), "the outlined crate"),
        )} stuck for good
      `,
      move: say`push ${ring("this crate")} ${name<never>("way")}`,
    },
    judged: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["push"] },
      look: say`
        ${ring("this crate")} can still finish only along ${outline(marked("push"), "the arrow", "the arrows")}
      `,
      move: say`push it ${name<never>("way")}`,
    },
    run: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: say`push ${ring("this crate")} ${name<never>("way")}`,
    },
    first: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["goal"] },
      look: say`
        A crate on ${outline(marked("goal"), "the outlined goal")} would wall
        off ${ring("the ringed one")}
      `,
      move: say`push it ${name<never>("way")}`,
    },
    plain: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: say`push ${ring("this crate")} ${name<never>("way")}`,
    },
  },
  id: [
    {
      table: ["kind", "goal", "crate", "man"],
      rows: {
        s: [0, 0, 0, 0],
        w: [1, 0, 0, 0],
        p: [2, 0, 0, 0],
        d: [3, 0, 0, 0],
        t: [0, 1, 0, 0],
        b: [0, 0, 1, 0],
        f: [0, 1, 1, 0],
        u: [0, 0, 0, 1],
        v: [0, 1, 0, 1],
      },
    },
  ],
  play: {
    gestures: {
      walk: { tap: "t", does: "walk there" },
      push: { drag: "o", behind: "s" },
    },
    draw: [
      { cells: "kind", painters: ["floor", "wall", "pit", "deepPit"] },
      { cells: "goal", painters: ["floor", "target"] },
      { cells: "crate", painters: ["floor", "barrel"] },
      { mover: "man", pushes: "push" },
    ],
    boards: ["6x5"],
    noMistakes: "Any line of pushes that finishes wins.",
    hintMarks: {
      ring: "the push to make: the crate, and the square it is pushed onto.",
      outline:
        "a crate a push would leave stuck, a goal to fill after, or, as arrows, the pushes that can still finish.",
      stripes: "another push of the crate that would leave a crate stuck.",
    },
  },
  hint: {
    planner: {
      pushes: "push",
      pieces: "crate",
      goals: "goal",
      ground: { layer: "kind", walls: [1], fills: [2], sinks: [3] },
      budget: 20000,
      rivals: { allowance: 40000, proof: 4000 },
    },
    say: [
      {
        step: "trap",
        when: trap,
        ring: setOf(oName, tName),
        terms: { way: wayName, own: ownName },
        marks: { outline: { victim }, stripes: { push: rival } },
      },
      {
        step: "judged",
        when: any(verdict.eq(onlyThese), verdict.eq(alsoThese)),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { push: goods } },
        relation: "judged",
      },
      {
        step: "run",
        when: run.ne(none),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        relation: "judged",
      },
      {
        step: "first",
        when: shuts.size.gt(0),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { goal: shuts } },
      },
      { step: "plain", ring: setOf(oName, tName), terms: { way: wayName } },
    ],
  },
  deal: { unplay: { move: "push", budget: 20000 } },
});
