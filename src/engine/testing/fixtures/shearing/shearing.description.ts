import { adj8, known, place, range, x, y } from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 12 });
const h = parameter({ min: 2, max: 12 });
const cornerClue = clue({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).eq(2),
});
const around = define((c: Cell) =>
  adj8(c).where((p) =>
    x(p)
      .minus(x(c))
      .ne(y(p).minus(y(c))),
  ),
);
const numberClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(0, 6),
  means: all(
    call<"num">("value", its.at).eq(2),
    around(its.at)
      .count((p) => call<"num">("value", p).eq(1))
      .eq(its.v),
  ),
});
const shaded = define((k: Cell) =>
  around(k).count((p) => call<"num">("value", p).eq(1)),
);
const open = define((k: Cell) => around(k).count((p) => call<"num">("value", p).ne(2)));
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");

export default game({
  game: "shearing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h, outline: { off: "corner", shape: "sheared" } }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 2).where((d) =>
        any(d.eq(2), all(cornerClue.at(cName).lt(0), numberClue.at(cName).lt(0))),
      ),
    },
  },
  define: { around, shaded, open },
  clues: { corner: cornerClue, number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "1", glyph: "###", paint: "shade" },
      2: { does: "mark it clear", key: "2", glyph: " x ", paint: "clear" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    boards: ["5x5"],
    hintMarks: {
      ring: "the cell the step decides.",
      outline: "the number the step reasons from.",
    },
  },
  deal: {
    answer: "a cell shaded at random, one in two",
    number: "on each clear cell, then as many hidden as the board stays at its tier",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.5, each: true }, rest: 2 },
    hide: "number",
  },
  id: [{ digits: "number", apart: "_" }],
  tiers: ["Easy"],
  names: { met: "a number already met", short: "a number short of shaded cells" },
  techniques: [
    rule(
      {
        id: "met",
        tier: "Easy",
        for: from({ k: allCells })
          .let(({ k }) => ({ n: numberClue.at(k) }))
          .where(({ k, n }) => all(n.ge(0), shaded(k).eq(n))),
      },
      ({ k, n }) => ({
        conclude: from({ c: around(k) })
          .where(({ c }) => not(known(c)))
          .every(({ c }) => place(c, 2)),
        says: told({ value: n }, ({ value }) => ({
          marks: { outline: setOf(k) },
          look: say`${outline(say`the ${value}`)} has its shaded cells`,
          move: say`
            ${ring("the open cell around it", "the open cells around it")} must
            be clear
          `,
        })),
      }),
    ),
    rule(
      {
        id: "short",
        tier: "Easy",
        for: from({ k: allCells })
          .let(({ k }) => ({ n: numberClue.at(k) }))
          .where(({ k, n }) => all(n.ge(0), open(k).eq(n))),
      },
      ({ k, n }) => ({
        conclude: from({ c: around(k) })
          .where(({ c }) => not(known(c)))
          .every(({ c }) => place(c, 1)),
        says: told({ value: n }, ({ value }) => ({
          marks: { outline: setOf(k) },
          look: say`${outline(say`the ${value}`)} needs every cell around it that is left`,
          move: say`${ring("that cell", "those cells")} must be shaded`,
        })),
      }),
    ),
  ],
});
