import { range } from "../../../../language/builtins.ts";
import { clue, game, parameter } from "../../../../language/game.ts";
import { call, name, type SetOf } from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 3 });
const allCells = name<SetOf<"cell">>("cells");
const k = name<never>("k");
const totalClue = clue({
  at: "board",
  fields: { item: { value: range(1, 3) }, many: { value: range(0, allCells.size) } },
  means: allCells
    .count((c) => call<"num">("value", c).eq(call<"num">("item", k)))
    .eq(call<"num">("many", k)),
});
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "portraying",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, 3) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, 3)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  clues: { total: totalClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {
      letters: "GVZ",
      pictures: {
        paint: { 1: "ghost", 2: "vampire", 3: "zombie" },
        names: { 1: "ghost", 2: "vampire", 3: "zombie" },
        pref: { kw: "monsters", name: "Monster representation" },
      },
    },
    counts: { total: "item" },
    countStyle: { kw: "count-style", name: "Count display" },
    boards: ["3x3"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's monster, then each hidden while the board still finishes",
    total: "every count",
    tier: "the one tier",
    sample: { latin: true },
    hide: "given",
  },
  id: [{ numbers: "total" }, { digits: "given", before: "," }],
  tiers: ["Easy"],
  names: {
    dup: "a placed monster's row and column",
    regionsFull: "every other monster already placed",
    single: "the only monster left in a square",
    hiddenSingle: "the only square left for a monster",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
  ],
});
