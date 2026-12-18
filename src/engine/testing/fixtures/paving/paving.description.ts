import { range } from "../../../../language/builtins.ts";
import { game, parameter } from "../../../../language/game.ts";
import { call, from, name, num, rule, type SetOf } from "../../../../language/term.ts";

const tiles = parameter({ min: 1, max: 10000 });
const d1 = parameter({ min: 0 });
const d2 = parameter({ min: 0 });
const solid = parameter({ min: 0, max: 3 });
const allCells = name<SetOf<"cell">>("cells");

export default game({
  game: "paving",
  help: { rules: "Put out every tile.", controls: "A tap on a lit tile puts it out." },
  produces: "position",
  sizes: { tiles, d1, d2, solid },
  space: { cells: "tiles", tiles: { by: "solid", w: "d1", h: "d2" }, units: [] },
  position: { lit: { domain: range(0, 1) } },
  freedom: { kind: "transition" },
  moves: {
    out: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("lit", a).eq(1)) },
      ({ a }) => ({
        set: [rule({ for: from({}).let(() => ({ c: a })) }, () => ({ lit: num(0) }))],
      }),
    ),
  },
  finish: [allCells.count((c) => call<"num">("lit", c).eq(0)).eq(tiles)],
  settings: {
    solid: {
      kind: "choice",
      gives: "size",
      kw: "type-of-solid",
      name: "Type of solid",
      doc: "Which solid's faces tile the board.",
      choices: [
        { name: "Tetrahedron", code: "t" },
        { name: "Cube", code: "c" },
        { name: "Octahedron", code: "o" },
        { name: "Icosahedron", code: "i" },
      ],
      default: 1,
    },
  },
  id: [{ values: "lit" }],
  play: {
    gestures: { out: { tap: "a", does: "put it out" } },
    draw: [{ pair: "lit", first: 0, glyphs: { 0: ".", 1: "o" } }],
    boards: ["c4x4", "t1x2", "o2x2", "i3x3"],
    default: "c4x4",
    noMistakes: "Putting out a tile cannot be a mistake.",
  },
});
