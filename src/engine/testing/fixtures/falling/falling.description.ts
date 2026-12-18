import {
  adj4,
  before,
  cell,
  cells,
  col,
  index,
  range,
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
  type Bool,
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

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const colors = parameter({ min: 1, max: 9 });
const joined = define(
  (s: Cell, c: Cell): Bool =>
    any(
      c.eq(s),
      all(
        call<"num">("tile", c).eq(call<"num">("tile", s)),
        adj4(c).some((n) => joined(s, n)),
      ),
    ),
);
const stays = define((s: Cell, c: Cell) =>
  all(call<"num">("tile", c).ne(0), not(joined(s, c))),
);
const cols = name<SetOf<"line">>("cols");
const left = define((s: Cell, c: Cell) =>
  before(col(c), cols).count((L) => cells(L).some((d) => stays(s, d))),
);
const below = define((s: Cell, c: Cell) =>
  cells(col(c)).count((d) => all(y(d).gt(y(c)), stays(s, d))),
);
const lone = define((c: Cell) =>
  all(
    call<"num">("tile", c).ne(0),
    adj4(c).every((n) => call<"num">("tile", n).ne(call<"num">("tile", c))),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const stuck = define(
  all(
    allCells.some((c) => call<"num">("tile", c).ne(0)),
    from({ c: allCells })
      .where(({ c }) => call<"num">("tile", c).ne(0))
      .every(({ c }) => lone(c)),
  ),
);
const leftName = name<never>("left");
const sName = name<never>("s");
const lastName = name<never>("last");
const springs = name<never>("springs");
const victim = name<never>("victim");
const rival = name<never>("rival");
const none = name<never>("none");
const verdict = name<never>("verdict");
const every = name<never>("every");
const only = name<never>("only");
const onlyThese = name<never>("onlyThese");
const kept = name<never>("kept");
const goods = name<never>("goods");
const alsoThese = name<never>("alsoThese");
const joins = name<never>("joins");

export default game({
  game: "falling",
  help: {
    rules: "Take every square off the board.",
    controls: "A press takes the group of squares it is in.",
  },
  produces: "position",
  sizes: { w, h, colors },
  space: { grid: { w, h }, units: [] },
  position: { tile: { domain: range(0, colors) } },
  freedom: { kind: "transition" },
  define: { joined, stays, left, below, lone, stuck },
  moves: {
    remove: rule(
      {
        for: from({ s: allCells }).where(({ s }) =>
          all(
            call<"num">("tile", s).ne(0),
            adj4(s).some((n) => call<"num">("tile", n).eq(call<"num">("tile", s))),
            from({ c: allCells })
              .where(({ c }) => joined(s, c))
              .every(({ c }) => index(c, allCells).ge(index(s, allCells))),
          ),
        ),
      },
      ({ s }) => ({
        set: [
          rule({ for: from({ c: allCells }) }, () => ({ tile: num(0) })),
          rule(
            {
              for: from({ c: allCells })
                .where(({ c }) => stays(s, c))
                .let(({ c }) => ({
                  t: cell(left(s, c), h.minus(1).minus(below(s, c))),
                })),
            },
            ({ c }) => ({ tile: call<"num">("tile", c) }),
          ),
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("tile", c).eq(0))],
  lose: [stuck],
  deadEnds: {
    stuck,
    last: from({ c: allCells })
      .where(({ c }) => call<"num">("tile", c).ne(0))
      .some(({ c }) =>
        from({ d: allCells })
          .where(({ d }) => d.ne(c))
          .every(({ d }) => call<"num">("tile", d).ne(call<"num">("tile", c))),
      ),
  },
  steps: {
    last: {
      ring: "cell",
      move: say`remove ${ring("this group")}`,
      effect: say`that clears the board`,
    },
    none: {
      ring: "cell",
      look: say`there is no other group`,
      move: say`remove ${ring("this group")}`,
    },
    lastOfColor: told({ color: "number" }, ({ color }) => ({
      ring: "cell",
      marks: { outline: ["cell"], stripes: ["cell"] },
      look: say`
        removing ${stripes(marked("cell"), "the striped group")} would leave ${outline(marked("cell"), "the outlined square")}
        the last ${color} one
      `,
      answers: say`One way to avoid it`,
      move: say`remove ${ring("this group")}`,
    })),
    stuck: {
      ring: "cell",
      marks: { stripes: ["cell"] },
      look: say`
        removing ${stripes(marked("cell"), "the striped group")} would leave
        no two touching squares of one color
      `,
      answers: say`One way to avoid it`,
      move: say`remove ${ring("this group")}`,
    },
    only: {
      ring: "cell",
      look: say`
        removing any other group would leave a board that can never be
        cleared
      `,
      move: say`remove ${ring("this group")}`,
    },
    onlyThese: told({ groups: "number" }, ({ groups }) => ({
      ring: "cell",
      marks: { outline: ["cell"] },
      look: say`
        only ${ring("this group")} and ${outline(
          marked("cell"),
          plural(groups, "the outlined group", "the outlined groups"),
        )} keep the board clearable
      `,
      move: say`remove ${ring("this group")}`,
    })),
    alsoThese: told({ groups: "number" }, ({ groups }) => ({
      ring: "cell",
      marks: { outline: ["cell"] },
      look: say`
        ${ring("this group")} and ${outline(
          marked("cell"),
          plural(groups, "the outlined group", "the outlined groups"),
        )} keep the board clearable; some others do not
      `,
      move: say`remove ${ring("this group")}`,
    })),
    anyGroup: {
      ring: "cell",
      look: say`removing any group now keeps the board clearable`,
      move: say`remove ${ring("this group")}`,
    },
    joins: told({ color: "number" }, ({ color }) => ({
      ring: "cell",
      marks: { outline: ["cell"] },
      look: say`
        ${outline(marked("cell"), "the outlined square")} has no ${color}
        square beside it
      `,
      answers: say`One way to bring one beside it`,
      move: say`remove ${ring("this group")}`,
    })),
    plain: { ring: "cell", move: say`remove ${ring("this group")}` },
  },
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
  },
  deal: {
    start:
      "a board built backward from empty, groups dropped in so that it can be cleared",
    backward: "tile",
  },
  id: [{ values: "tile", least: 1 }],
  play: {
    gestures: { remove: { tap: "s", does: "take its group" } },
    draw: [{ colors: "tile", bounds: "joined", empty: 0 }],
    bounds: { area: { min: 2 } },
    boards: ["5x5c3", "10x15c4"],
    noMistakes: "The groups may be taken in any order.",
    noTranspose:
      "Squares fall down and columns close to the left, so a board on its side is another puzzle.",
    losses: "Stuck",
    hintMarks: {
      ring: "the group to remove, ringed with an edge that shows on a group of any color.",
      outline:
        "a square that is the last of its color, or has no square of its color beside it; or the other groups that also keep the board clearable.",
      stripes:
        "another group whose removal would leave the board so it can never be cleared.",
    },
  },
  hint: {
    planner: {
      clears: "remove",
      layer: "tile",
      fewest: "lone",
      budget: { states: 60000, restart: 500, tries: 110 },
      rivals: { allowance: 4000, proof: 400 },
    },
    say: [
      {
        step: "last",
        when: leftName.eq(0),
        ring: allCells.where((c) => joined(sName, c)),
      },
      {
        step: "lastOfColor",
        when: springs.eq(lastName),
        ring: allCells.where((c) => joined(sName, c)),
        terms: { color: call<"num">("tile", victim) },
        marks: { outline: { cell: setOf(victim) }, stripes: { cell: rival } },
      },
      {
        step: "stuck",
        when: springs.eq(stuck),
        ring: allCells.where((c) => joined(sName, c)),
        marks: { stripes: { cell: rival } },
      },
      {
        step: "none",
        when: verdict.eq(none),
        ring: allCells.where((c) => joined(sName, c)),
        relation: "judged",
      },
      {
        step: "anyGroup",
        when: verdict.eq(every),
        ring: allCells.where((c) => joined(sName, c)),
        relation: "judged",
      },
      {
        step: "only",
        when: verdict.eq(only),
        ring: allCells.where((c) => joined(sName, c)),
        relation: "judged",
      },
      {
        step: "onlyThese",
        when: verdict.eq(onlyThese),
        ring: allCells.where((c) => joined(sName, c)),
        terms: { groups: kept },
        marks: { outline: { cell: goods } },
        relation: "judged",
      },
      {
        step: "alsoThese",
        when: verdict.eq(alsoThese),
        ring: allCells.where((c) => joined(sName, c)),
        terms: { groups: kept },
        marks: { outline: { cell: goods } },
        relation: "judged",
      },
      {
        step: "joins",
        when: joins.ne(sName),
        ring: allCells.where((c) => joined(sName, c)),
        terms: { color: call<"num">("tile", joins) },
        marks: { outline: { cell: setOf(joins) } },
      },
      { step: "plain", ring: allCells.where((c) => joined(sName, c)) },
    ],
  },
});
