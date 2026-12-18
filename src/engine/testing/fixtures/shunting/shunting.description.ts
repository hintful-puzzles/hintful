import { abs, adj4, cell, index, range, x, y } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { marked, outline, ring, say, when } from "../../../../language/say.ts";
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
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const apart = define((a: Cell, b: Cell) =>
  abs(x(a).minus(x(b))).plus(abs(y(a).minus(y(b)))),
);
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");
const goalName = name<never>("goal");
const tName = name<never>("t");
const home = name<never>("home");
const eName = name<never>("e");
const staysName = name<never>("stays");

export default game({
  game: "shunting",
  help: {
    rules: "Put the trucks in order, after the empty bay.",
    controls: "A shunt brings trucks towards the empty bay.",
    callouts: [
      rule(
        {
          for: from({})
            .let(() => ({ a: cell(0, 0) }))
            .let(() => ({ b: cell(w.minus(1), h.minus(1)) })),
        },
        ({ a, b }) => ({
          marks: { outline: { bay: setOf(a), last: setOf(b) } },
          says: say`
            ${outline(marked("bay"), "the empty bay")} is first and ${outline(marked("last"), "the highest truck")}
            is last
          `,
        }),
      ),
    ],
  },
  produces: "tiles in order",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: { truck: { domain: range(0, w.times(h).minus(1)), arranged: num(1) } },
  freedom: { kind: "transition" },
  define: { apart },
  moves: {
    shunt: rule(
      {
        for: from({ e: allCells })
          .where(({ e }) => call<"num">("truck", e).eq(0))
          .in(() => ({ t: allCells }))
          .where(({ e, t }) => all(t.ne(e), any(y(t).eq(y(e)), t.in(adj4(e))))),
      },
      ({ e, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ truck: num(0) })),
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                all(c.ne(t), apart(e, c).plus(apart(c, t)).eq(apart(e, t))),
              ),
            },
            ({ c }) => ({
              truck: call<"num">(
                "truck",
                adj4(c).the((d) => apart(d, t).lt(apart(c, t))),
              ),
            }),
          ),
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("truck", c).eq(index(c, allCells)))],
  deadEnds: {
    parity: from({ e: allCells })
      .where(({ e }) => call<"num">("truck", e).eq(0))
      .some(({ e }) =>
        from({ a: allCells })
          .in(() => ({ b: allCells }))
          .where(({ a, b }) =>
            all(
              index(a, allCells).lt(index(b, allCells)),
              call<"num">("truck", a).gt(call<"num">("truck", b)),
            ),
          )
          .count()
          .plus(x(e))
          .plus(y(e))
          .mod(2)
          .ne(0),
      ),
  },
  steps: {
    parked: told({ truck: "number" }, ({ truck }) => ({
      ring: "truck",
      marks: { outline: ["truck"] },
      look: say`
        ${outline(truck, "the empty bay")} is the place of ${ring(say`truck ${truck}`)}
      `,
      move: say`shunt it into place`,
    })),
    aside: told({ goal: "number", stays: "flag" }, ({ goal, stays }) => ({
      ring: "truck",
      aim: say`truck ${goal}`,
      move: say`shunt ${ring("this truck")}${when(stays, "", "aside")}`,
    })),
  },
  deal: {
    start: "a random order the shunts can finish",
    arrange: {
      layer: "truck",
      mend: "parity",
      swap: call<"num">("truck", cName).ne(0),
    },
  },
  hint: {
    planner: { homing: "shunt", layer: "truck", hole: "e", to: "t" },
    say: [
      {
        step: "parked",
        when: all(call<"num">("truck", tName).eq(goalName), eName.eq(home)),
        ring: setOf(tName),
        marks: { outline: { truck: setOf(eName) } },
        terms: { truck: call<"num">("truck", tName) },
      },
      {
        step: "aside",
        ring: setOf(tName),
        terms: { goal: goalName, stays: staysName },
      },
    ],
  },
  id: [{ list: "truck" }],
  play: {
    gestures: {
      shunt: {
        tap: "t",
        does: "shunt it towards the empty bay",
        arrows: { beside: "e", does: "shunt the truck beside the empty bay" },
      },
    },
    weighs: { shunt: apart(eName, tName) },
    draw: [{ tiles: "truck", hole: 0, sort: "truck" }],
    boards: ["3x2"],
    noMistakes: "A shunt can be taken back.",
    hintMarks: { ring: "the truck to shunt.", outline: "the empty bay it goes to." },
  },
});
