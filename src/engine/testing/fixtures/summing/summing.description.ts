import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import {
  all,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
} from "../../../../language/term.ts";

const places = parameter({ min: 2, max: 9 });
const target = parameter({ min: 1, max: 999 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "summing",
  help: {
    rules: "Add the numbers into the pot until it holds the target.",
    controls: "A tap on a number adds it into the pot.",
  },
  produces: "position",
  sizes: { places, target },
  space: { cells: "places", units: [] },
  position: {
    value: { domain: range(0, 999) },
    pot: { domain: range(0, 1), once: num(1) },
    hi: { domain: range(0, 999), carried: true },
    sign: { domain: range(0, 1), carried: true },
    lo: { domain: range(0, 999), carried: true },
  },
  freedom: { kind: "transition" },
  moves: {
    add: rule(
      {
        for: from({ b: allCells })
          .where(({ b }) => call<"num">("pot", b).eq(1))
          .in(() => ({ a: allCells }))
          .where(({ b, a }) => all(a.ne(b), call<"num">("value", a).gt(0))),
      },
      ({ b, a }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: b })) }, () => ({
            value: call<"num">("value", b).plus(call<"num">("value", a)),
            hi: call<"num">("value", b),
            sign: num(1),
            lo: call<"num">("value", a),
          })),
          rule({ for: from({}).let(() => ({ c: a })) }, () => ({ value: num(0) })),
        ],
      }),
    ),
  },
  finish: [allCells.some((c) => call<"num">("value", c).eq(target))],
  settings: {
    places: {
      kind: "number",
      gives: "size",
      letter: "",
      kw: "places",
      name: "Places",
      doc: "How many numbers the board deals.",
      min: 2,
      max: 9,
      default: 5,
      words: "{n} places",
    },
  },
  id: [
    { values: "value" },
    { values: "pot", before: "," },
    { number: "target", before: "=" },
    { blank: "hi" },
    { blank: "sign" },
    { blank: "lo" },
  ],
  play: {
    gestures: { add: { tap: "a", does: "adds it into the pot" } },
    draw: [
      {
        cards: "value",
        sort: "number",
        row: 3,
        target: "target",
        beneath: ["hi", { layer: "sign", glyphs: ["", "+"] }, "lo"],
      },
    ],
    boards: ["5", "6"],
    default: "5",
    noMistakes: "Adding a number cannot be a mistake.",
  },
});
