import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { call, name, type SetOf } from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 9 });
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "squaring",
  produces: "latin",
  sizes: { w },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    hintNotes: "implicit",
    boards: ["4x4", "5x5"],
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's number, then each hidden while the board still finishes",
    tier: "the one tier",
    sample: { latin: true },
    hide: "given",
  },
  id: [{ digits: "given", apart: "_" }],
  tiers: ["Easy"],
  names: {
    dup: "a placed number's row and column",
    single: "the only number left in a square",
    regionsFull: "every other number already placed",
    hiddenSingle: "the only square left for a number",
    set: "numbers already accounted for",
    wing: "a wing",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Easy", rung: "set" },
    { use: "latin.fish", tier: "Easy", rung: "set" },
    { use: "latin.wing", tier: "Easy", rung: "wing" },
  ],
});
