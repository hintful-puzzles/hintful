import {
  adj4,
  cells,
  col,
  connected,
  first,
  index,
  known,
  nth,
  place,
  range,
  row,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { one } from "../../../../language/kinds.ts";
import { outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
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
const numberClue = clue((self: ClueKind<"cell">) => ({
  at: "cell",
  value: range(
    1,
    setOf(row(its.at), col(its.at)).max((L) => cells(L).size),
  ),
  complete: true,
  means: any(
    call<"num">("value", its.at).eq(1),
    from({ L: setOf(row(its.at), col(its.at)) })
      .in(({ L }) => ({ p: cells(L) }))
      .where(({ p }) => all(p.ne(its.at), self.at(p).eq(its.v)))
      .every(({ p }) => call<"num">("value", p).eq(1)),
  ),
}));
const allCells = name<SetOf<"cell">>("cells");
const lines = name<SetOf<"line">>("lines");
const none = name<never>("none");

export default game({
  game: "numbering",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  shape: [
    from({ c: allCells })
      .where(({ c }) => call<"num">("value", c).eq(1))
      .every(({ c }) => adj4(c).every((p) => call<"num">("value", p).eq(2))),
    connected(allCells.where((c) => call<"num">("value", c).eq(2))),
  ],
  clues: { number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "[ ]", paint: "shade" },
      2: { does: "circle it", key: "X", glyph: "( )", paint: "ring" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    plain: ["number"],
    boards: ["5x5"],
    hintMarks: {
      ring: "the square the step decides.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer:
      "a Latin square's numbers, and squares shaded at random while the clear squares stay joined",
    number: "a repeated number on each shaded square",
    tier: "the one tier",
    sample: { build: { value: 1 } },
    latin: { kind: "number", under: 1 },
  },
  id: [{ cells: "number" }],
  tiers: ["Easy"],
  names: {
    besideShaded: "a square beside a shaded one",
    sameLine: "a number already clear in its line",
    sandwich: "a sandwich",
    pair: "a touching pair",
    boxedIn: "a clear square's last neighbor",
  },
  techniques: [
    rule(
      {
        id: "besideShaded",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .in(({ c }) => ({ x: adj4(c) }))
          .where(({ x }) => not(known(x))),
      },
      ({ c, x }) => ({
        conclude: place(x, 2),
        says: {
          marks: { outline: setOf(c) },
          look: say`${ring("this square")} is beside ${outline("a shaded one")}`,
          move: say`it must be clear`,
        },
      }),
    ),
    rule(
      {
        id: "sameLine",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(2))
          .let(({ c }) => ({ n: numberClue.at(c) })),
      },
      ({ c, n }) => ({
        conclude: from({ L: setOf(row(c), col(c)) })
          .in(({ L }) => ({ p: cells(L) }))
          .where(({ p }) => all(p.ne(c), numberClue.at(p).eq(n)))
          .every(({ p }) => place(p, 1)),
        says: {
          terms: { n },
          marks: { outline: setOf(c) },
          look: say`
            ${outline(say`the clear ${n}`)} shares a line with ${ring(say`the ringed ${n}`, say`each ringed ${n}`)}
          `,
          move: say`${ring(say`that ${n}`, say`those ${n}s`)} must be shaded`,
        },
      }),
    ),
    rule(
      {
        id: "sandwich",
        tier: "Easy",
        for: from({ L: lines })
          .in(({ L }) => ({ c: cells(L) }))
          .let(({ L, c }) => ({ e: nth(cells(L), index(c, cells(L)).plus(2)) }))
          .where(({ c, e }) => all(e.ne(none), numberClue.at(e).eq(numberClue.at(c)))),
      },
      ({ L, c, e }) => ({
        conclude: place(nth(cells(L), index(c, cells(L)).plus(1)), 2),
        says: told({ n: numberClue.at(c) }, ({ n }) => ({
          marks: { outline: setOf(c, e) },
          look: say`${outline(say`the outlined ${n}s`)} sit one square apart`,
          move: say`${ring("the square between them")} must be clear`,
        })),
      }),
    ),
    rule(
      {
        id: "pair",
        tier: "Easy",
        for: from({ L: lines })
          .in(({ L }) => ({ c: cells(L) }))
          .let(({ L, c }) => ({ q: nth(cells(L), index(c, cells(L)).plus(1)) }))
          .where(({ c, q }) => all(q.ne(none), numberClue.at(q).eq(numberClue.at(c)))),
      },
      ({ L, c, q }) => ({
        conclude: from({ p: cells(L) })
          .where(({ p }) =>
            all(p.ne(c), p.ne(q), numberClue.at(p).eq(numberClue.at(c))),
          )
          .every(({ p }) => place(p, 1)),
        says: told({ n: numberClue.at(c) }, ({ n }) => ({
          marks: { outline: setOf(c, q), stripes: cells(L) },
          look: say`${outline(say`the outlined ${n}s`)} touch`,
          move: say`${ring(say`the ringed ${n}`, say`the ringed ${n}s`)} must be shaded`,
        })),
      }),
    ),
    one.cell({
      as: "boxedIn",
      tier: "Easy",
      with: ({ c, U }) => ({
        square: call<"num">("value", c).ne(1),
        options: adj4(c).where((p) => call<"num">("value", p).ne(1)),
        move: place(first(U), 2),
      }),
      says: ({ c }) => ({
        marks: { outline: setOf(c) },
        look: say`
          ${ring("this square")} is ${outline("the outlined clear square")}'s
          last unshaded neighbor
        `,
        move: say`it must be clear`,
      }),
    }),
  ],
});
