import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { call, from, name, num, rule, type SetOf } from "../../../../language/term.ts";

const seats = parameter({ min: 2, max: 9 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "seating",
  help: { rules: "Empty every seat.", controls: "A tap on a taken seat empties it." },
  produces: "position",
  sizes: { seats },
  space: { cells: "seats", units: [] },
  position: { taken: { domain: range(0, 1) } },
  freedom: { kind: "transition" },
  moves: {
    leave: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("taken", a).eq(1)) },
      ({ a }) => ({
        set: [rule({ for: from({}).let(() => ({ c: a })) }, () => ({ taken: num(0) }))],
      }),
    ),
  },
  finish: [allCells.count((c) => call<"num">("taken", c).eq(0)).eq(seats)],
  settings: {
    seats: {
      kind: "number",
      gives: "size",
      letter: "",
      kw: "seats",
      name: "Seats",
      doc: "How many seats the row has.",
      min: 2,
      max: 9,
      default: 5,
      words: "{n} seats",
    },
  },
  id: [{ values: "taken" }],
  play: {
    gestures: { leave: { tap: "a", does: "empty it" } },
    draw: [{ pair: "taken", first: 0, glyphs: { 0: ".", 1: "o" } }],
    boards: ["3", "5", "9"],
    default: "5",
    noMistakes: "Emptying a seat cannot be a mistake.",
  },
});
