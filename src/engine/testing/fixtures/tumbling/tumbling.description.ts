import { define, game, parameter } from "../../../../language/game.ts";
import { marked, outline, plural, ring, say, when } from "../../../../language/say.ts";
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
  game: "tumbling",
  help: {
    rules: "Gather the paint onto every face of the solid.",
    controls:
      "A key or a press rolls the solid across the side of its tile that lies that way.",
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
      doc: "Which solid rolls.",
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
    noMistakes: "No roll can be a mistake, only longer.",
    hintMarks: {
      ring: "the square to roll onto, in the hint's color.",
      outline:
        "the painted square the hint is working toward, in a second color: *the outlined square*, in its words. It stays outlined through every roll on the way to it.",
    },
  },
  deal: {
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
