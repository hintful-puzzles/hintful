import {
  adj4,
  before,
  cell,
  cells,
  col,
  index,
  range,
  y,
} from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, plural, ring, say, stripes } from "../../language/say.ts";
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
} from "../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const colors = parameter({ min: 1, max: 9 });
const sub = parameter({ min: 1, max: 2 });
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
const allCells = name<SetOf<"cell">>("cells");
const gain = define((s: Cell) =>
  setOf(0, allCells.count((c) => joined(s, c)).minus(sub)).max((v) => v),
);
const lone = define((c: Cell) =>
  all(
    call<"num">("tile", c).ne(0),
    adj4(c).every((n) => call<"num">("tile", n).ne(call<"num">("tile", c))),
  ),
);
const stuck = define(
  all(
    allCells.some((c) => call<"num">("tile", c).ne(0)),
    from({ c: allCells })
      .where(({ c }) => call<"num">("tile", c).ne(0))
      .every(({ c }) => lone(c)),
  ),
);
const integers = name<never>("integers");
const score = name<"num">("score");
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
  game: "samegame",
  catalog: {
    name: "Same Game",
    aliases: ["Chain Shot"],
    description: "Block-clearing puzzle",
    objective: "Clear the grid by removing touching groups of the same color squares.",
    collection: "original",
    family: "moves",
    similar: "Chain Shot, Clickomania, Mahki",
  },
  help: {
    rules: `Try to empty the playing area completely, by removing connected
groups of two or more squares of the same color. Then try to score
as much as possible, by removing large groups at a time instead of
small ones.`,
    controls: `${controls}

A square's group is the squares of its color connected to it. While a
group is highlighted, the status line prints the number of squares in
it and the score you would gain by removing them. When a group goes,
the squares above fall down to fill the space, and if you empty a whole
column then the other columns move left to close the gap. You cannot
remove a single isolated square: try to avoid dead-end positions where
all remaining squares are isolated. The cursor wraps round at the
edges of the grid.`,
    hints: `**Hint** shows a group to remove next, one that still leaves a board that can
be cleared. It searches for a way to clear the board from wherever you are,
so it carries on from your own moves too. It is about clearing the board,
not about the score: the group it picks is not always the one that scores
the most.

${hintMarks}

The step says why it picked that group where it can show it. A square that
is the last of its color can never be removed, so a hint warns you off a
group whose removal would leave one, or would leave no two squares of one
color side by side. Where it has checked every other group, it says which of
them could also go next. Otherwise it points out a square with no partner of
its color beside it that the removal brings one to.

If no way to clear the board is left, the hint says so, and the thing to do
is undo. **Show solution** clears the board for you.`,
    callouts: [
      rule({ for: from({}).let(() => ({ c: cell(0, 0) })) }, ({ c }) => ({
        marks: {
          outline: {
            cell: allCells.where((d) =>
              call<"num">("tile", d).eq(call<"num">("tile", c)),
            ),
          },
        },
        says: say`
          ${outline(marked("cell"), "the playing area")} is empty: every group
          is removed
        `,
      })),
    ],
  },
  produces: "position",
  sizes: { w, h, colors, sub },
  space: { grid: { w, h }, units: [] },
  position: {
    tile: { domain: range(0, colors) },
    score: { domain: integers, over: "board", carried: true },
  },
  freedom: { kind: "transition" },
  define: { joined, stays, left, below, gain, lone, stuck },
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
          { score: score.plus(gain(s).times(gain(s))) },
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
      doc: "How many different colors the squares come in; at least 3. Fewer colors make bigger groups.",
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
      doc: "How many points removing a group of <em>n</em> squares scores: (n-1)² or (n-2)². Under (n-2)², the default, a group of two scores nothing, so it pays even more to save up large groups.",
      choices: [{ name: "(n-1)²", words: "alt. scoring" }, { name: "(n-2)²" }],
      default: 1,
    },
  },
  unusedLetters: { r: "size" },
  deal: {
    start:
      "a board built backward from empty, groups dropped in so that it can be cleared",
    backward: "tile",
  },
  id: [{ values: "tile", least: 1 }, { blank: "score" }],
  play: {
    gestures: { remove: { tap: "s", selects: "joined", does: "remove its group" } },
    draw: [{ colors: "tile", bounds: "joined", empty: 0 }],
    bounds: { area: { min: 2 } },
    wrap: true,
    boards: ["5x5c3s2", "5x10c3s2", "10x15c3s2", "10x15c4s2", "15x20c4s2"],
    score: "score",
    losses: "Stuck",
    noMistakes:
      "Any order of removals that empties the grid wins, so there is no single answer to check a move against.",
    noTranspose:
      "Squares fall down and emptied columns close up to the left, so a board turned on its side would be a different puzzle.",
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
