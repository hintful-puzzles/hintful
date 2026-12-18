import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { call, name, type SetOf } from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 9 });
const plain = parameter({ min: 0, max: 1 });
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");
const i = name<never>("i");

export default game({
  game: "lettering",
  produces: "latin",
  sizes: { w, plain },
  space: { grid: { w, h: w }, units: ["rows", "cols"] },
  answer: { value: { sort: "cell", domain: range(1, w) } },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, w)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  freedom: { kind: "fill" },
  play: {
    numbers: {},
    labels: { start: i.plus(1), glyph: true },
    boards: ["4x4", "6x6", "6x6i"],
    boardTiers: { "4x4": ["Easy", "Easy"], "6x6i": ["Normal", "Normal"] },
    boardSkips: { "6x6": ["Normal"] },
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a Latin square",
    given: "every square's letter, then each hidden while the board still finishes",
    tier: "one of the tiers",
    sample: { latin: true },
    hide: "given",
  },
  settings: {
    plain: {
      kind: "choice",
      gives: "size",
      after: "tier",
      choices: [
        {
          name: "E first",
          code: "",
          letters: "eabcdfghijklmnopqrstuvwxyz",
          bounds: { tiers: { Normal: { shorter: { min: 5 } } } },
        },
        {
          name: "In order",
          code: "i",
          letters: "abcdefghijklmnopqrstuvwxyz",
          least: 4,
          tiers: ["Normal", "Tricky"],
        },
      ],
    },
  },
  id: [{ digits: "given", apart: "_" }],
  tiers: ["Easy", "Normal", "Tricky"],
  names: {
    dup: "a placed letter's row and column",
    regionsFull: "every other letter already placed",
    single: "the only letter left in a square",
    hiddenSingle: "the only square left for a letter",
    set: "letters already accounted for",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Normal", rung: "set" },
    { use: "latin.fish", tier: "Tricky", rung: "set" },
  ],
});
