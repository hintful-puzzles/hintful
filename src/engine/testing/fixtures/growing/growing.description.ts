import { adj4, cells, known, place, range } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { outline, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 12 });
const h = parameter({ min: 2, max: 12 });
const need = define((S: Term<SetOf<"cell">>) =>
  num(2).minus(S.count((c) => call<"num">("value", c).eq(1))),
);
const open = define((S: Term<SetOf<"cell">>) => S.where((c) => not(known(c))));
const lit = define((c: Cell) => adj4(c).count((d) => call<"num">("value", d).eq(1)));
const free = define((c: Cell) => adj4(c).where((d) => not(known(d))));
const region = name<SetOf<"region region">>("region");
const allCells = name<SetOf<"cell">>("cells");
const dealt = name<never>("dealt");

export default game({
  game: "growing",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, regions: { region: dealt }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { need, open, lit, free },
  shape: [
    region.every((r) =>
      cells(r)
        .count((c) => call<"num">("value", c).eq(1))
        .eq(2),
    ),
    from({ c: allCells })
      .where(({ c }) => call<"num">("value", c).eq(1))
      .every(({ c }) => lit(c).eq(1)),
  ],
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    boards: ["6x6"],
    hintMarks: {
      ring: "the squares the step decides.",
      stripes: "the region the step is about.",
      outline: "the shaded squares the step reasons from.",
    },
  },
  deal: {
    answer: "dominoes at random, none touching another along a side, packed densely",
    region:
      "a region grown round each shaded square, joined in twos, some dominoes dealt as regions of their own, then mended until the board finishes at the tier",
    tier: "one of the tiers, the board finished at it and not at the tier below",
    sample: { dominoes: { value: 1 }, rest: 2 },
    grow: {
      partition: "region",
      holds: 2,
      smallest: 3,
      closed: { oneIn: [2, 4], atMostOneIn: 3 },
    },
  },
  id: [{ walls: "region" }],
  tiers: ["Easy", "Normal"],
  names: {
    fullRegion: "a region with its two shaded squares",
    exactRegion: "a region needing every open square",
    domino: "a finished domino",
    partner: "a shaded square's only partner",
    between: "a square that would touch two",
  },
  techniques: [
    rule(
      {
        id: "fullRegion",
        tier: "Easy",
        for: from({ r: region })
          .let(({ r }) => ({ O: open(cells(r)) }))
          .where(({ r, O }) => all(O.size.gt(0), need(cells(r)).eq(0))),
      },
      ({ r, O }) => ({
        conclude: O.every((c) => place(c, 2)),
        says: {
          marks: { stripes: cells(r) },
          look: say`${stripes("this region")} has its two shaded squares`,
          move: say`${ring("its open square", "its open squares")} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "exactRegion",
        tier: "Easy",
        for: from({ r: region })
          .let(({ r }) => ({ O: open(cells(r)) }))
          .where(({ r, O }) => all(O.size.gt(0), need(cells(r)).eq(O.size))),
      },
      ({ r, O }) => ({
        conclude: O.every((c) => place(c, 1)),
        says: {
          marks: { stripes: cells(r) },
          look: say`${stripes("this region")} needs every open square`,
          move: say`${ring("its open square", "its open squares")} must be shaded`,
        },
      }),
    ),
    rule(
      {
        id: "domino",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .in(({ c }) => ({ d: adj4(c) }))
          .where(({ d }) => call<"num">("value", d).eq(1))
          .let(({ c, d }) => ({
            O: adj4(c)
              .plus(adj4(d))
              .where((e) => not(known(e))),
          }))
          .where(({ O }) => O.size.gt(0)),
      },
      ({ c, d, O }) => ({
        conclude: O.every((e) => place(e, 2)),
        says: {
          marks: { outline: setOf(c).plus(setOf(d)) },
          look: say`${outline("these two shaded squares")} make a domino`,
          move: say`${ring()} must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "between",
        tier: "Normal",
        for: from({ x: allCells }).where(({ x }) => all(not(known(x)), lit(x).ge(2))),
      },
      ({ x }) => ({
        conclude: place(x, 2),
        says: {
          marks: { outline: adj4(x).where((d) => call<"num">("value", d).eq(1)) },
          look: say`${ring()} would touch two shaded squares`,
          move: say`it must be crossed out`,
        },
      }),
    ),
    rule(
      {
        id: "partner",
        tier: "Normal",
        for: from({ c: allCells })
          .where(({ c }) => all(call<"num">("value", c).eq(1), lit(c).eq(0)))
          .let(({ c }) => ({ F: free(c) }))
          .where(({ F }) => F.size.eq(1)),
      },
      ({ c, F }) => ({
        conclude: F.every((d) => place(d, 1)),
        says: {
          marks: { outline: setOf(c) },
          look: say`
            ${outline("this shaded square")} has no shaded neighbor and one open
            one
          `,
          move: say`${ring()} must be shaded`,
        },
      }),
    ),
  ],
});
