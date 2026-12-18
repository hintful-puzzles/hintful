import { adj4, adj8, index } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, ring, say, stripes, when } from "../../language/say.ts";
import {
  all,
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
const allCells = name<SetOf<"cell">>("cells");
const owed = define((c: Cell) =>
  call<SetOf<"cell">>("flips", c).where((d) =>
    all(
      call<"num">("grid", d).eq(1),
      not(
        from({ e: allCells })
          .where(({ e }) => index(e, allCells).gt(index(c, allCells)))
          .some(({ e }) => d.in(call<SetOf<"cell">>("flips", e))),
      ),
    ),
  ),
);
const stripesCell = name<SetOf<never>>("stripesCell");
const outlineCell = name<SetOf<never>>("outlineCell");
const cName = name<never>("c");
const dName = name<never>("d");
const leftName = name<never>("left");
const onlyName = name<never>("only");

export default game({
  game: "flip",
  catalog: {
    name: "Flip",
    description: "Tile inversion puzzle",
    objective: "Flip groups of squares to light them all up at once.",
    collection: "original",
    family: "moves",
  },
  help: {
    rules: `Light up every square: an unlit square holds a {{pair:0}} and a lit one
a {{pair:1}}. Pressing a square flips a group of squares,
each from one piece to the other. Which group depends on the game mode,
and the Type menu has a section for each:

{{rulesets}}`,
    controls: `${controls}

In either mode, the diagram on each piece indicates which other
squares will flip.`,
    hints: `Pressing a square twice undoes it, and the order of presses never
matters, so an answer is simply a set of squares to press once each.
**Hint** takes the answer with the fewest presses and works through it
left to right along the top row, then along the next row down. A square
it has gone past is never pressed again.

That order is what gives a press a reason. Once the hint has gone past
every other square that flips some unlit square, the one square left is
the only one that can still light it, so it has to be pressed: *"Row by
row, only this square can still light the outlined square, so it must
be pressed. It flips the striped ones too."* With {{choice:ruleset:0}} this is the
square directly below an unlit one, which is the whole method: get the top
row right and each row after it is settled by the row above.

${hintMarks}

A striped square is not part of the reason. The press flips it along
with the rest, and a square further on will set it right if it needs it.

The presses that come first, the top row's with {{choice:ruleset:0}}, have no reason
of that kind: a square further on could still undo whatever they change.
For those the hint says how many presses the board takes and that the
ringed square is one of them: *"The whole board can be lit in 5 presses,
and no fewer. One of them: press this square."* When only one set of
presses lights the board at all, it says so instead. And the last press
says that it is the last: *"Press this square: that lights the outlined
squares and finishes the board."*`,
    callouts: [
      rule(
        {
          for: from({ c: allCells }).where(({ c }) =>
            call<SetOf<"cell">>("flips", c).size.eq(
              allCells.max((d) => call<SetOf<"cell">>("flips", d).size),
            ),
          ),
        },
        ({ c }) => ({
          marks: {
            outline: { square: setOf(c) },
            stripes: { flipped: call<SetOf<"cell">>("flips", c) },
          },
          says: say`
            the diagram on ${outline(marked("square"), "a square")} shows ${stripes(marked("flipped"), "the squares")}
            a press on it flips
          `,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [], relations: { flips: "dealt" } },
  position: { grid: { domain: setOf<"num">(0, 1) } },
  freedom: { kind: "transition" },
  define: { owed },
  moves: {
    press: rule(
      {
        for: from({ c: allCells }).where(({ c }) =>
          call<SetOf<"cell">>("flips", c).size.gt(0),
        ),
      },
      ({ c }) => ({
        set: [
          rule({ for: from({ d: call<SetOf<"cell">>("flips", c) }) }, ({ d }) => ({
            grid: num(1).minus(call<"num">("grid", d)),
          })),
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("grid", c).eq(0))],
  steps: {
    lastChance: {
      ring: "cell",
      marks: { outline: ["cell"], stripes: ["cell"] },
      wordings: [
        {
          when: stripesCell.size.eq(0),
          look: say`
            row by row, only ${ring("this square")} can still light ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )}
          `,
          move: say`it must be pressed`,
        },
        {
          when: stripesCell.size.eq(1),
          look: say`
            row by row, only ${ring("this square")} can still light ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )}
          `,
          move: say`
            it must be pressed. It flips ${stripes(marked("cell"), "the striped one")}
            too
          `,
        },
        {
          look: say`
            row by row, only ${ring("this square")} can still light ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )}
          `,
          move: say`
            it must be pressed. It flips ${stripes(marked("cell"), "the striped ones")}
            too
          `,
        },
      ],
    },
    fromTheAnswer: told({ left: "number", only: "flag" }, ({ left, only }) => ({
      ring: "cell",
      look: when(
        only,
        say`
          there is only one way to light the whole board, and it takes ${left}
          presses
        `,
        say`the whole board can be lit in ${left} presses, and no fewer`,
      ),
      move: say`press ${ring("this square")}`,
    })),
    lastPress: {
      ring: "cell",
      marks: { outline: ["cell"] },
      wordings: [
        {
          when: outlineCell.size.eq(0),
          move: say`press ${ring("this square")}`,
          effect: say`that finishes the board`,
        },
        {
          move: say`press ${ring("this square")}`,
          effect: say`
            that lights ${outline(
              marked("cell"),
              "the outlined square",
              "the outlined squares",
            )} and finishes the board
          `,
        },
      ],
    },
  },
  settings: {
    ruleset: {
      kind: "choice",
      gives: "ruleset",
      choices: [
        {
          name: "Crosses",
          code: "c",
          rule: "Pressing a square flips it and the squares above, below and to either side.",
        },
        {
          name: "Random",
          code: "r",
          rule: "Pressing a square flips it and some of the eight around it, as the diagram in the square shows.",
        },
      ],
    },
  },
  deal: {
    start:
      "a random set of presses applied to the lit board, dealt again until some square is unlit",
    relations: {
      flips: {
        by: "ruleset",
        from: {
          Crosses: setOf(cName).plus(adj4(cName)),
          Random: {
            grow: setOf(cName),
            beside: adj4(dName),
            within: adj8(cName),
            add: allCells.sum((c) => adj4(c).size),
            distinct: true,
          },
        },
      },
    },
    scramble: { press: 0.5 },
  },
  id: [{ bits: "flips" }, { bits: "grid", before: "," }],
  play: {
    gestures: { press: { tap: "c", does: "flip it and some of its neighbors" } },
    draw: [
      { pair: "grid", first: 1, glyphs: { 0: ".", 1: "#" } },
      { diagram: "flips" },
    ],
    boards: ["3x3", "4x4", "5x5", "3x4r", "4x5r", "5x6r"],
    default: "5x5",
    noMistakes:
      "Pressing a square twice undoes it, and the order of presses never matters, so no press can be wrong, only unneeded.",
    hintMarks: {
      ring: "the square to press.",
      outline:
        "the unlit squares the press is for: the ones only it can still light, no square further on flipping them, or on the last press every unlit square left.",
      stripes: "the other squares that press flips, unlit or lit.",
    },
  },
  hint: {
    planner: { toggles: "press", layer: "grid", relation: "flips" },
    say: [
      {
        step: "lastPress",
        when: leftName.eq(1),
        ring: setOf(cName),
        marks: {
          outline: {
            cell: allCells.where((d) => all(call<"num">("grid", d).eq(1), d.ne(cName))),
          },
        },
      },
      {
        step: "lastChance",
        when: owed(cName).size.gt(0),
        ring: setOf(cName),
        marks: {
          outline: { cell: owed(cName) },
          stripes: {
            cell: call<SetOf<"cell">>("flips", cName)
              .minus(owed(cName))
              .minus(setOf(cName)),
          },
        },
      },
      {
        step: "fromTheAnswer",
        ring: setOf(cName),
        terms: { left: leftName, only: onlyName },
        relation: "oneOf",
      },
    ],
  },
});
