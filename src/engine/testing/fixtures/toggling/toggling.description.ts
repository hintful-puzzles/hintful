import { adj4, adj8, index, range, x, y } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { marked, outline, ring, say, stripes, when } from "../../../../language/say.ts";
import {
  all,
  any,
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
const goal = define((c: Cell) => x(c).plus(y(c)).mod(2));
const allCells = name<SetOf<"cell">>("cells");
const owed = define((c: Cell) =>
  call<SetOf<"cell">>("changes", c).where((d) =>
    all(
      call<"num">("shade", d).ne(goal(d)),
      not(
        from({ e: allCells })
          .where(({ e }) => index(e, allCells).gt(index(c, allCells)))
          .some(({ e }) => d.in(call<SetOf<"cell">>("changes", e))),
      ),
    ),
  ),
);
const stripesCell = name<SetOf<never>>("stripesCell");
const cName = name<never>("c");
const dName = name<never>("d");
const leftName = name<never>("left");
const onlyName = name<never>("only");

export default game({
  game: "toggling",
  help: {
    rules: "Make the board a checkerboard.",
    controls: "A press changes the squares of its set.",
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [], relations: { changes: "dealt" } },
  position: { shade: { domain: range(0, 1) } },
  freedom: { kind: "transition" },
  define: { goal, owed },
  moves: {
    press: rule(
      {
        for: from({ c: allCells }).where(({ c }) =>
          call<SetOf<"cell">>("changes", c).size.gt(0),
        ),
      },
      ({ c }) => ({
        set: [
          rule({ for: from({ d: call<SetOf<"cell">>("changes", c) }) }, ({ d }) => ({
            shade: num(1).minus(call<"num">("shade", d)),
          })),
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("shade", c).eq(goal(c)))],
  steps: {
    final: {
      ring: "cell",
      move: say`press ${ring("this square")}`,
      effect: say`that finishes the board`,
    },
    due: {
      ring: "cell",
      marks: { outline: ["cell"], stripes: ["cell"] },
      wordings: [
        {
          when: stripesCell.size.eq(0),
          look: say`
            only ${ring("this square")} can still change ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )}
          `,
          move: say`it must be pressed`,
        },
        {
          look: say`
            only ${ring("this square")} can still change ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )}
          `,
          move: say`
            it must be pressed. It changes ${stripes(
              marked("cell"),
              "the striped square",
              "the striped squares",
            )} too
          `,
        },
      ],
    },
    planned: told({ left: "number", only: "flag" }, ({ left, only }) => ({
      ring: "cell",
      look: when(
        only,
        say`the one answer takes ${left} presses`,
        say`an answer takes ${left} presses`,
      ),
      move: say`press ${ring("this square")}`,
    })),
  },
  settings: {
    way: {
      kind: "choice",
      gives: "ruleset",
      choices: [
        { name: "Across", code: "a", rule: "A press changes its square and the next." },
        { name: "Grown", code: "g", rule: "A press changes a set grown at random." },
      ],
    },
  },
  deal: {
    start: "random presses from the checkerboard",
    relations: {
      changes: {
        by: "way",
        from: {
          Across: allCells.where((d) =>
            all(y(d).eq(y(cName)), any(x(d).eq(x(cName)), x(d).eq(x(cName).plus(1)))),
          ),
          Grown: {
            grow: setOf(cName),
            beside: adj4(dName),
            within: adj8(cName),
            add: num(2).times(allCells.size),
            distinct: true,
          },
        },
      },
    },
    scramble: { press: 0.5 },
  },
  id: [{ bits: "changes" }, { bits: "shade", before: "," }],
  play: {
    gestures: { press: { tap: "c", does: "change the squares of its set" } },
    draw: [
      { pair: "shade", first: 0, glyphs: { 0: "o", 1: "x" } },
      { diagram: "changes" },
    ],
    boards: ["2x2", "3x1", "3x3g"],
    noMistakes: "A press can be taken back by another.",
    hintMarks: {
      ring: "the square to press.",
      outline: "the squares only it can still change.",
      stripes: "the other squares it changes.",
    },
  },
  hint: {
    planner: { toggles: "press", layer: "shade", relation: "changes" },
    say: [
      { step: "final", when: leftName.eq(1), ring: setOf(cName) },
      {
        step: "due",
        when: owed(cName).size.gt(0),
        ring: setOf(cName),
        marks: {
          outline: { cell: owed(cName) },
          stripes: { cell: call<SetOf<"cell">>("changes", cName).minus(owed(cName)) },
        },
      },
      {
        step: "planned",
        ring: setOf(cName),
        terms: { left: leftName, only: onlyName },
        relation: "oneOf",
      },
    ],
  },
});
