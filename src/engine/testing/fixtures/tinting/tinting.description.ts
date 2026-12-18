import { cell, range } from "../../../../language/builtins.ts";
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

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const shades = parameter({ min: 2, max: 11 });
const limit = parameter({ min: 0 });
const integers = name<never>("integers");
const allCells = name<SetOf<"cell">>("cells");
const presses = name<"num">("presses");

export default game({
  game: "tinting",
  help: {
    rules: "Bring every square back to its first tint within the limit.",
    controls: "A press steps its square's tint on.",
  },
  produces: "position",
  sizes: { w, h, shades, limit },
  space: { grid: { w, h }, units: [] },
  position: {
    tint: { domain: range(0, shades.minus(1)) },
    pressed: { domain: range(0, 1) },
    presses: { domain: integers, over: "board", checked: range(0, limit.plus(1)) },
  },
  freedom: { kind: "transition" },
  moves: {
    press: rule({ for: from({ c: allCells }) }, ({ c }) => ({
      set: [
        rule({ for: from({}).let(() => ({ d: c })) }, ({ d }) => ({
          tint: call<"num">("tint", d).plus(1).mod(shades),
          pressed: num(1).minus(call<"num">("pressed", d)),
        })),
        { presses: presses.plus(1) },
      ],
    })),
  },
  finish: [allCells.every((c) => call<"num">("tint", c).eq(0)), presses.le(limit)],
  lose: [
    all(
      presses.ge(limit),
      allCells.some((c) => call<"num">("tint", c).ne(0)),
    ),
  ],
  settings: {
    shades: {
      kind: "number",
      gives: "size",
      letter: "c",
      kw: "shades",
      name: "Shades",
      doc: "How many tints a square steps through.",
      min: 2,
      max: 11,
      default: 6,
      words: "{n} shades",
    },
  },
  id: [
    { values: "tint", digits: true },
    { number: "limit", before: "," },
    { blank: "pressed" },
    { blank: "presses" },
  ],
  play: {
    gestures: { press: { tap: "c", does: "step its tint on" } },
    draw: [{ colors: "tint", bounds: "unlike", from: cell(w.minus(1), 0) }],
    boards: ["3x2c3", "12x12c6"],
    default: "12x12c6",
    noMistakes: "Any press can be stepped on round.",
    limit: "limit",
    losses: "Misses",
  },
});
