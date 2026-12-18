import { chain, range, step, to } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { all, call, name, type SetOf } from "../../../../language/term.ts";

const w = parameter({ min: 4, max: 4 });
const cName = name<never>("c");
const d = name<never>("d");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");
const none = name<never>("none");

export default game({
  game: "pointing",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, 4), to: step(cName, d) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, 4)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  freedom: { kind: "fill" },
  play: {
    numbers: {
      pictures: {
        paint: { 1: "arrowUp", 2: "arrowDown", 3: "arrowLeft", 4: "arrowRight" },
        names: { 1: "up", 2: "down", 3: "left", 4: "right" },
      },
    },
    highlights: [
      {
        when: chain(cName).some((g) =>
          all(call<"num">("value", g).gt(0), to(g).eq(none)),
        ),
        paint: "goal",
        pref: { kw: "out", name: "Highlight arrows leading off the board" },
      },
      {
        when: all(to(cName).ne(none), cName.in(chain(to(cName)))),
        paint: "error",
        pref: { kw: "loop", name: "Highlight loops" },
        on: false,
      },
    ],
    boards: ["4x4"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's arrow, then each hidden while the board still finishes",
    tier: "the one tier",
    sample: { latin: true },
    hide: "given",
  },
  id: [{ digits: "given" }],
  tiers: ["Easy"],
  names: {
    dup: "a placed arrow's row and column",
    regionsFull: "every other arrow already placed",
    single: "the only arrow left in a square",
    hiddenSingle: "the only square left for an arrow",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
  ],
});
