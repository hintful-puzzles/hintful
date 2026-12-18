import { cells, known, nth, place, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { outline, piece, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  type Num,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 4, step: 2 });
const h = parameter({ min: 4, step: 2 });
const flip = define((d: Num) => num(3).minus(d));
const sq = define((L: Term<"line">, i: Num) => nth(cells(L), i));
const window = define((L: Term<"line">, i: Num) =>
  setOf(sq(L, i), sq(L, i.plus(1)), sq(L, i.plus(2))),
);
const lines = name<SetOf<"line">>("lines");
const domain = name<SetOf<"num">>("domain");
const rows = name<SetOf<"line">>("rows");

export default game({
  game: "pairing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { flip, sq, window },
  shape: [
    from({ L: lines })
      .in(({ L }) => ({ i: range(0, cells(L).size.minus(3)) }))
      .every(({ L, i }) =>
        not(
          all(
            call<"num">("value", sq(L, i)).eq(call<"num">("value", sq(L, i.plus(1)))),
            call<"num">("value", sq(L, i.plus(1))).eq(
              call<"num">("value", sq(L, i.plus(2))),
            ),
          ),
        ),
      ),
    from({ L: lines })
      .in(() => ({ d: domain }))
      .every(({ L, d }) =>
        num(2)
          .times(cells(L).count((c) => call<"num">("value", c).eq(d)))
          .eq(cells(L).size),
      ),
  ],
  given: ["value"],
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "put a block in it", key: "1", glyph: " 1 ", paint: "block" },
      2: { does: "put a disc in it", key: ["0", "2"], glyph: " 0 ", paint: "disc" },
    },
    primary: 1,
    secondary: 2,
    click: "cycle",
    boards: ["4x4", "6x6"],
    default: "6x6",
    defaultTier: "Normal",
    boardTiers: { "4x4": ["Easy", "Easy"] },
    variants: [{ board: "6x6", with: ["unique"], tier: "Normal" }],
    hintMarks: {
      ring: "the square to fill.",
      outline: "the squares the step reasons from.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "built a square at a time, then every square the ladder decides",
    given: "every square's piece, then each hidden while the board still finishes",
    tier: "one of the tiers, the board finished at it and not at the tier below",
    sample: { build: true },
    hide: "given",
  },
  settings: {
    unique: {
      kind: "flag",
      gives: "variation",
      letter: "u",
      kw: "unique-rows-and-columns",
      name: "Unique rows and columns",
      words: "unique",
      rule: "no two rows may be the same, and no two columns.",
    },
  },
  id: [{ dots: "given", cases: [2, 1] }],
  variations: {
    unique: {
      add: {
        shape: [
          from({ A: lines })
            .in(() => ({ B: lines }))
            .where(({ A, B }) => all(B.ne(A), A.in(rows).eq(B.in(rows))))
            .every(({ A, B }) =>
              range(0, cells(A).size.minus(1)).some((i) =>
                call<"num">("value", sq(A, i)).ne(call<"num">("value", sq(B, i))),
              ),
            ),
        ],
      },
    },
  },
  tiers: ["Easy", "Normal"],
  names: { threes: "avoiding three in a row", quota: "a full quota" },
  techniques: [
    rule(
      {
        id: "threes",
        tier: "Easy",
        for: from({ L: lines })
          .in(({ L }) => ({ i: range(0, cells(L).size.minus(3)) }))
          .let(({ L, i }) => ({ W: window(L, i) }))
          .in(({ W }) => ({ x: W }))
          .where(({ x }) => not(known(x)))
          .in(() => ({ d: domain }))
          .where(({ W, x, d }) =>
            from({ c: W })
              .where(({ c }) => c.ne(x))
              .every(({ c }) => call<"num">("value", c).eq(d)),
          ),
      },
      ({ W, x, d }) => ({
        conclude: place(x, flip(d)),
        says: told({ held: d, fill: flip(d) }, ({ held, fill }) => ({
          marks: { outline: W.where((c) => c.ne(x)) },
          look: say`${outline("the outlined cells")} already hold ${piece(held)}s`,
          follows: say`${ring("this cell")} would make three in a row`,
          move: say`it must hold a ${piece(fill)}`,
        })),
      }),
    ),
    rule(
      {
        id: "quota",
        tier: "Normal",
        for: from({ L: lines })
          .in(() => ({ d: domain }))
          .where(({ L, d }) =>
            num(2)
              .times(cells(L).count((c) => call<"num">("value", c).eq(d)))
              .eq(cells(L).size),
          )
          .in(({ L }) => ({ x: cells(L) }))
          .where(({ x }) => not(known(x))),
      },
      ({ L, d, x }) => ({
        conclude: place(x, flip(d)),
        says: told({ full: d, fill: flip(d) }, ({ full, fill }) => ({
          marks: { stripes: cells(L), reads: cells(L) },
          look: say`${stripes("this line")} already holds all its ${piece(full)}s`,
          move: say`${ring("this cell")} must hold a ${piece(fill)}`,
        })),
      }),
    ),
  ],
});
