import { define, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { marked, outline, plural, ring, say, when } from "../../language/say.ts";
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
} from "../../language/term.ts";

const tiles = parameter({ min: 1, max: 10000 });
const d1 = parameter({ min: 0 });
const d2 = parameter({ min: 0 });
const solid = parameter({ min: 0, max: 3 });
const nfaces = parameter({ min: 4, max: 20 });
const allFaces = name<SetOf<"face">>("faces");
const painted = define(allFaces.every((f) => call<"num">("paint", f).eq(1)));
const plain = define((c: Cell) => call<"num">("blue", c).eq(0));
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");
const down = name<"face">("down");
const outlineSquare = name<SetOf<never>>("outlineSquare");
const up = name<never>("up");
const lands = name<never>("lands");
const sName = name<never>("s");
const rName = name<never>("r");
const leftName = name<never>("left");
const forced = name<never>("forced");
const goalName = name<never>("goal");
const anotherName = name<never>("another");
const again = name<never>("again");
const laterName = name<never>("later");
const comesRound = name<never>("comesRound");

export default game({
  game: "cube",
  catalog: {
    name: "Cube",
    description: "Rolling cube puzzle",
    objective: "Pick up all the painted squares by rolling the cube over them.",
    collection: "original",
    family: "moves",
  },
  help: {
    rules: `Roll the cube around the grid, picking up the painted squares on its
faces. Try to get all the painted squares on to the object at the same
time, in as few moves as possible.`,
    controls: `Use the arrow keys to roll the cube, or 8, 2, 4 and 6 on the numeric
keypad, or click the mouse where you want it to roll towards. After every roll, the grid square and cube
face that you brought into contact swap their colors, so that a
plain cube face can pick up a painted square, but a painted face rolled
on to a plain square puts it down again.

On the triangular grids a triangle has one flat side, above or below it, and two sloping ones. Up or Down, whichever points at the flat side, rolls the solid across it, and Left and Right roll it across the sloping sides. The diagonal keys of the numeric keypad (7, 9, 1 and 3) make the same three rolls: the two that lean toward the flat side both cross it, and each of the other two crosses the sloping side it leans toward.

When you have mastered the cube, use the Type menu to select other
regular solids!`,
    hints: `**Hint** shows the next roll rather than making it. No roll in Cube is
forced, so the hint plans a line of rolls that gathers every
painted square onto the solid, and shows it one roll at a time. Each
run of rolls ends by picking a square up, and the rolls on the way say
which square that is. On the cube and the tetrahedron the line is a
shortest one; on the octahedron and the icosahedron it is a good one,
not always the shortest.

${hintMarks}

Two things catch everyone out, and the hint says them where they come
up. A square is picked up only by a plain face, so rolling straight on
to a painted square can land a painted face on it and pick nothing
up: then the hint goes round to come at it another way. And a
painted face rolled on to a plain square leaves its paint there.
Late in the game, with most faces painted, that is often the only
way on: the hint says when no square can be picked up without putting
some paint down first, and when the paint it leaves is picked up again
by another face. That is how paint moves from one face to another.

A painted face rolled on to a painted square changes nothing, so
the hint's line may cross painted squares on its way.

On a custom grid much larger than the ones on the Type menu, the search
can run out before it finds a line, and the hint says so.

*Show solution…* plans the same way, but all the way to the end, and
rolls the solid along the whole line from wherever it stands, one roll
after another. As with the hint, the line is a shortest one on the cube
and the tetrahedron, and need not be on the other two solids. One
undo takes the whole line back. If the search runs out before the end,
it says so and leaves the board as it was.`,
    parameters: {
      after: `A grid of squares wider than it is tall, or taller than it is wide, is
dealt whichever way round [fits your screen](features#board-shape). A
grid of triangles is always dealt the way you chose it: its two numbers
swapped give the same patch upside down, not on its side.`,
    },
    callouts: [
      rule(
        { for: from({ s: allCells }).where(({ s }) => call<"num">("at", s).eq(1)) },
        ({ s }) => ({
          marks: { outline: { square: setOf(s) } },
          says: say`
            the solid has paint on every face, and may finish on ${outline(marked("square"), "any square")}
          `,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { tiles, d1, d2, solid, nfaces },
  space: {
    cells: "tiles",
    tiles: { by: "solid", w: "d1", h: "d2" },
    faces: "nfaces",
    units: [],
    tables: {
      dest: { of: ["cell", "num"], to: "cell" },
      source: { of: ["cell", "num", "face"], to: "face" },
      down: { of: [], to: "face" },
    },
  },
  position: {
    blue: { domain: setOf<"num">(0, 1) },
    at: { domain: setOf<"num">(0, 1), once: num(1) },
    paint: { domain: setOf<"num">(0, 1), over: "faces" },
  },
  freedom: { kind: "transition" },
  define: { painted, plain },
  views: ["plain"],
  moves: {
    roll: rule(
      {
        for: from({ s: allCells })
          .where(({ s }) => call<"num">("at", s).eq(1))
          .in(() => ({ r: setOf<"num">(0, 1, 2, 3) }))
          .where(({ s, r }) => call<"cell">("dest", s, r).ne(none)),
      },
      ({ s, r }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: s })) }, () => ({ at: num(0) })),
          rule(
            { for: from({}).let(() => ({ c: call<"cell">("dest", s, r) })) },
            () => ({ at: num(1) }),
          ),
          rule(
            { for: from({ f: allFaces }).where(({ f }) => any(f.ne(down), painted)) },
            ({ f }) => ({
              paint: call<"num">("paint", call<"face">("source", s, r, f)),
            }),
          ),
          rule(
            {
              for: from({})
                .let(() => ({ f: down }))
                .where(() => not(painted)),
            },
            () => ({ paint: call<"num">("blue", call<"cell">("dest", s, r)) }),
          ),
          rule(
            {
              for: from({})
                .let(() => ({ c: call<"cell">("dest", s, r) }))
                .where(() => not(painted)),
            },
            () => ({ blue: call<"num">("paint", call<"face">("source", s, r, down)) }),
          ),
        ],
      }),
    ),
  },
  finish: [painted],
  deadEnds: {
    short: allCells
      .count((c) => call<"num">("blue", c).eq(1))
      .plus(allFaces.count((f) => call<"num">("paint", f).eq(1)))
      .lt(allFaces.size),
  },
  steps: {
    collect: told({ left: "number" }, ({ left }) => ({
      ring: "square",
      wordings: [
        {
          when: left.eq(0),
          move: say`roll onto ${ring("the ringed square")}, leaving no painted squares`,
        },
        {
          move: say`
            roll onto ${ring("the ringed square")}, leaving ${plural(
              left,
              "1 painted square",
              say`${left} painted squares`,
            )}
          `,
        },
      ],
    })),
    travel: {
      ring: "square",
      marks: { outline: ["square"] },
      wordings: [
        {
          when: outlineSquare.size.eq(0),
          move: say`roll onto ${ring("the ringed square")}`,
        },
        {
          aim: outline(marked("square"), "the outlined square"),
          move: say`roll onto ${ring("the ringed square")}`,
        },
      ],
    },
    comeRound: {
      ring: "square",
      marks: { outline: ["square"] },
      aim: outline(marked("square"), "the outlined square"),
      look: say`the roll onto it would land a painted face on it`,
      answers: say`Instead`,
      move: say`roll onto ${ring("the ringed square")}`,
    },
    forcedDrop: {
      ring: "square",
      marks: { outline: ["square"] },
      wordings: [
        {
          when: outlineSquare.size.eq(0),
          look: say`paint must go down before any comes up`,
          move: say`roll onto ${ring("the ringed square")}`,
          effect: say`it leaves paint`,
        },
        {
          aim: outline(marked("square"), "the outlined square"),
          look: say`paint must go down before any comes up`,
          move: say`roll onto ${ring("the ringed square")}`,
          effect: say`it leaves paint`,
        },
      ],
    },
    drop: told({ another: "flag", later: "flag" }, ({ another, later }) => ({
      ring: "square",
      marks: { outline: ["square"] },
      wordings: [
        {
          when: outlineSquare.size.eq(0),
          move: say`roll onto ${ring("the ringed square")}`,
          effect: say`
            it leaves paint${when(
              another,
              ", for another face to pick up",
              when(later, ", to pick up again later", ""),
            )}
          `,
        },
        {
          aim: outline(marked("square"), "the outlined square"),
          move: say`roll onto ${ring("the ringed square")}`,
          effect: say`
            it leaves paint${when(
              another,
              ", for another face to pick up",
              when(later, ", to pick up again later", ""),
            )}
          `,
        },
      ],
    })),
  },
  settings: {
    solid: {
      kind: "choice",
      gives: "size",
      kw: "type-of-solid",
      name: "Type of solid",
      doc: "Which solid you roll: a <em>Tetrahedron</em>, a <em>Cube</em>, an <em>Octahedron</em> or an <em>Icosahedron</em>. The cube rolls on a grid of squares; the other three roll on a grid of triangles. There are always as many painted squares as the solid has faces.",
      choices: [
        { name: "Tetrahedron", code: "t" },
        { name: "Cube", code: "c" },
        { name: "Octahedron", code: "o" },
        { name: "Icosahedron", code: "i" },
      ],
      default: 1,
    },
  },
  id: [{ bits: "blue", upper: true }, { at: "at", before: "," }, { blank: "paint" }],
  play: {
    gestures: { roll: { aim: "s", toward: "r" } },
    draw: [
      { tiling: "blue", sort: "square" },
      { solid: "at", faces: "paint" },
    ],
    boards: ["c4x4", "t1x2", "o2x2", "i3x3"],
    default: "c4x4",
    noMistakes:
      "Every position of the solid is a step on the way to the answer, so no roll can be wrong, only longer.",
    hintMarks: {
      ring: "the square to roll onto, in the hint's color.",
      outline:
        "the painted square the hint is working toward, in a second color: *the outlined square*, in its words. It stays outlined through every roll on the way to it.",
    },
  },
  deal: {
    start:
      "as many painted squares as the solid has faces, spread evenly over the classes of square its faces can rest on, and the solid on a plain square with no face painted",
    rolls: { lands: "dest", carries: "source", down: "down" },
    sprinkle: {
      layer: "blue",
      counts: { 1: nfaces },
      spread: "classes",
      once: { layer: "at", on: "plain" },
      room: {
        counts: "all the painted squares",
        once: "the solid on an empty square",
        doc: "Either way the grid needs room for every painted square with a square to spare for the solid to start on.",
      },
    },
  },
  hint: {
    planner: { gathers: "roll", budget: 2000000 },
    say: [
      {
        step: "collect",
        when: lands.eq(up),
        ring: setOf(call<"cell">("dest", sName, rName)),
        terms: { left: leftName },
      },
      {
        step: "forcedDrop",
        when: all(lands.eq(down), forced),
        ring: setOf(call<"cell">("dest", sName, rName)),
        marks: { outline: { square: goalName } },
      },
      {
        step: "drop",
        when: lands.eq(down),
        ring: setOf(call<"cell">("dest", sName, rName)),
        terms: { another: again.eq(anotherName), later: again.eq(laterName) },
        marks: { outline: { square: goalName } },
      },
      {
        step: "comeRound",
        when: comesRound,
        ring: setOf(call<"cell">("dest", sName, rName)),
        marks: { outline: { square: goalName } },
      },
      {
        step: "travel",
        ring: setOf(call<"cell">("dest", sName, rName)),
        marks: { outline: { square: goalName } },
      },
    ],
  },
});
