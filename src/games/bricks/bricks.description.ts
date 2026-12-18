import {
  adj8,
  at,
  cells,
  known,
  nth,
  place,
  range,
  row,
  stretch,
  x as xOf,
  y,
} from "../../language/builtins.ts";
import {
  type ClueKind,
  clue as clueOf,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, plural, ring, say, stripes } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
  withPlace,
} from "../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const holeClue = clueOf({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).eq(2),
});
const around = define((c: Cell) =>
  adj8(c).where((p) =>
    xOf(p)
      .minus(xOf(c))
      .ne(y(p).minus(y(c))),
  ),
);
const numberClue: ClueKind<"cell"> = clueOf({
  at: "cell",
  value: range(0, 6),
  means: all(
    call<"num">("value", its.at).eq(2),
    around(its.at)
      .count((p) => call<"num">("value", p).eq(1))
      .eq(its.v),
  ),
});
const below = define((c: Cell) => around(c).where((p) => y(p).gt(y(c))));
const sq = define((L: Term<"line">, i: Num) => nth(cells(L), i));
const run = define((c: Cell) =>
  stretch(
    row(c),
    c,
    cells(row(c)).where((x) => call<"num">("value", x).eq(1)),
  ),
);
const supportable = define((c: Cell) =>
  below(c).some((p) => call<"num">("value", p).ne(2)),
);
const shaded = define((k: Cell) =>
  around(k).count((p) => call<"num">("value", p).eq(1)),
);
const open = define((k: Cell) => around(k).count((p) => call<"num">("value", p).ne(2)));
const allCells = name<SetOf<"cell">>("cells");
const rows = name<SetOf<"line">>("rows");
const cName = name<never>("c");
const outlineName = name<never>("outline");

export default game({
  game: "bricks",
  catalog: {
    name: "Bricks",
    description: "Hexagonal shading puzzle",
    objective: "Shade cells in the hexagonal grid, each one supported from below.",
    collection: "unreleased",
    family: "shading",
    similar: "Tawamurenga",
  },
  help: {
    rules: `You're given a hexagonal grid with numbers in some of its cells. Your objective is to shade several cells while following these rules:

1. Each shaded cell must have at least one shaded cell below it (unless it's on the bottom row).
2. There can't be 3 or more consecutive shaded cells in a horizontal line.
3. A number indicates the amount of shaded cells around it.
4. Cells with numbers cannot be shaded.`,
    controls: `${controls}

The number pad moves the cursor to all six neighbors of a cell: 4 and 6 along its row, 7 and 9 to the two cells above it, and 1 and 3 to the two below. Up and Down zigzag, keeping to the column the cursor is in. Hold Shift while moving the cursor to mark clear every empty cell it leaves and enters, or Ctrl to mark those cells clear even where they are shaded.`,
    sections: [
      {
        heading: "What the cells show",
        body: "A cell you have decided is not shaded is *clear*: it takes a color of its own, with a faint cross. The numbers sit on lighter cells.",
      },
    ],
    origins:
      "This genre was invented by [Nikoli](https://www.nikoli.co.jp/) under the name *Tawamurenga*.",
    hints: `**Hint** explains the next step rather than simply making it. Each step decides one cell: either it must be shaded, or it must *stay clear*, which means making it clear (right-click, or Space). The hint reasons from the numbers and your own shaded and clear cells, so it carries on from wherever you are.

${hintMarks}

A *shaded brick*, in the hint's words, is a cell you have shaded. Where a sentence says "this cell", it means the ringed one; the thinner rings in another color are the "outlined" cells it names.

Each step is one of the rules at work on a single cell: shading it would make three in a row, leave it with nothing shaded beneath it to rest on, or give a number too many shaded neighbors; or clearing it would leave a shaded brick above with nothing to rest on, or leave a number unable to reach its count.

If a brick or a cross is wrong, the hint asks you to fix the highlighted mistakes first, and the wrong one turns red, as it does for **Check & save**, whether or not it breaks a rule yet. A broken rule is marked as well: a bar over three in a row, a brick with nothing to rest on in red, a number in red. On an Unreasonable board it may stop and say that nothing further follows by deduction.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(numberClue) })
            .let(({ k }) => ({ c: at(k) }))
            .let(({ c }) => ({
              S: around(c).where((p) => call<"num">("value", p).eq(1)),
            }))
            .where(({ S }) => S.size.gt(1)),
        },
        ({ c, S }) => ({
          marks: { outline: { number: setOf(c) }, stripes: { shaded: S } },
          says: say`
            ${outline(marked("number"), "a number")} counts ${stripes(marked("shaded"), "the shaded cells")}
            around it
          `,
        }),
      ),
      rule(
        {
          for: from({ c: allCells })
            .where(({ c }) => call<"num">("value", c).eq(1))
            .let(({ c }) => ({
              S: below(c).where((p) => call<"num">("value", p).eq(1)),
            }))
            .where(({ S }) => S.size.gt(0)),
        },
        ({ c, S }) => ({
          marks: { outline: { top: setOf(c) }, stripes: { under: S } },
          says: say`
            ${outline(marked("top"), "a shaded cell")} above the bottom row rests
            on ${stripes(marked("under"), "shading")} below it
          `,
        }),
      ),
    ],
  },
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h, outline: { off: "hole", shape: "sheared" } }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 2).where((d) =>
        any(d.eq(2), all(holeClue.at(cName).lt(0), numberClue.at(cName).lt(0))),
      ),
    },
  },
  define: { around, below, sq, run, supportable, shaded, open },
  shape: [
    from({ L: rows })
      .in(({ L }) => ({ i: range(0, cells(L).size.minus(3)) }))
      .every(({ L, i }) =>
        not(
          all(
            call<"num">("value", sq(L, i)).eq(1),
            call<"num">("value", sq(L, i.plus(1))).eq(1),
            call<"num">("value", sq(L, i.plus(2))).eq(1),
          ),
        ),
      ),
    from({ c: allCells })
      .where(({ c }) => call<"num">("value", c).eq(1))
      .every(({ c }) =>
        any(
          y(c).eq(h.minus(1)),
          below(c).some((p) => call<"num">("value", p).eq(1)),
        ),
      ),
  ],
  clues: { hole: holeClue, number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "1", glyph: "###", paint: "shade" },
      2: { does: "mark it clear", key: ["0", "2"], glyph: " x ", paint: "clear" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    click: "cycle",
    boards: ["6x7", "8x10"],
    bounds: { tiers: { Unreasonable: { area: { min: 5 } } } },
    hintMarks: {
      ring: "the cell the step decides. The sentence says whether it must be shaded or stay clear.",
      outline:
        "what the step reasons from: a number, the shaded bricks beside the cell, the cells beneath it or the brick above it.",
    },
  },
  deal: {
    answer:
      "bricks laid from the bottom row up, at random, at least 40% of the squares",
    number: "on each clear square, then as many hidden as the board stays at its tier",
    tier: "one of the tiers",
    sample: { build: { value: 1, order: "upward", share: 0.6666666667, least: 0.4 } },
    hide: "number",
  },
  id: [{ digits: "number", apart: "_", codes: { 7: "hole 0" } }],
  tierLetters: "en",
  tierAliases: { t: "Unreasonable" },
  tiers: ["Easy", "Unreasonable"],
  names: {
    strandSupport: "a shaded brick's only support",
    undercount: "a number short of shaded cells",
    three: "avoiding three in a row",
    unsupported: "a cell with nothing to rest on",
    overcount: "a number already met",
  },
  techniques: [
    rule(
      {
        id: "strandSupport",
        tier: "Easy",
        for: from({ a: allCells }).where(({ a }) =>
          all(call<"num">("value", a).eq(1), y(a).lt(h.minus(1))),
        ),
      },
      ({ a }) => ({
        conclude: all(
          supportable(a),
          from({ c: below(a) })
            .where(({ c }) =>
              all(
                not(known(c)),
                from({ p: below(a) })
                  .where(({ p }) => p.ne(c))
                  .every(({ p }) => call<"num">("value", p).eq(2)),
              ),
            )
            .every(({ c }) => place(c, 1)),
        ),
        says: {
          shown: "each",
          marks: { outline: setOf(a) },
          look: say`
            ${outline("the outlined shaded brick above")} rests only on ${ring("this cell")};
            clearing it would strand that brick
          `,
          move: say`it must be shaded`,
        },
      }),
    ),
    rule(
      {
        id: "undercount",
        tier: "Easy",
        for: from({ k: allCells })
          .let(({ k }) => ({ n: numberClue.at(k) }))
          .where(({ n }) => n.ge(0)),
      },
      ({ k, n }) => ({
        conclude: all(
          open(k).ge(n),
          any(
            open(k).gt(n),
            from({ c: around(k) })
              .where(({ c }) => not(known(c)))
              .every(({ c }) => place(c, 1)),
          ),
        ),
        says: told({ clue: k, value: n }, ({ clue, value }) => ({
          shown: "each",
          marks: { outline: setOf(k) },
          look: say`
            ${outline(clue, say`the outlined ${value}`)} beside ${ring("this cell")}
            can't reach ${value} shaded ${plural(value, "neighbor", "neighbors")}
            without it
          `,
          move: say`it must be shaded`,
        })),
      }),
    ),
    rule({ id: "three", tier: "Easy", for: from({ L: rows }) }, ({ L }) => ({
      conclude: all(
        from({ c: cells(L) })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .every(({ c }) => run(c).size.le(2)),
        from({ c: cells(L) })
          .where(({ c }) => all(not(known(c)), withPlace(c, 1, run(c).size.gt(2))))
          .every(({ c }) => place(c, 2)),
      ),
      says: {
        shown: "each",
        fact: {
          marks: { outline: withPlace(cName, 1, run(cName)) },
          look: say`
            Shading ${ring("this cell")}, next to ${outline(
              "the outlined shaded brick",
              "the outlined shaded bricks",
            )}, would make three in a row
          `,
          move: say`it must stay clear`,
        },
      },
    })),
    rule(
      {
        id: "unsupported",
        tier: "Easy",
        for: from({ c: allCells }).where(({ c }) =>
          all(not(known(c)), y(c).lt(h.minus(1)), not(supportable(c))),
        ),
      },
      ({ c }) => ({
        conclude: place(c, 2),
        says: {
          shown: "each",
          marks: { outline: below(c).where((p) => holeClue.at(p).lt(0)) },
          wordings: [
            {
              when: outlineName.size.eq(0),
              look: say`
                Shading ${ring("this cell")} would leave it with no shaded brick
                beneath it to rest on
              `,
              move: say`it must stay clear`,
            },
            {
              when: outlineName.size.eq(1),
              look: say`
                ${outline("the outlined cell")} below ${ring("this cell")} is all it
                could rest on, and it isn't a shaded brick
              `,
              move: say`it must stay clear`,
            },
            {
              look: say`
                ${outline("the outlined cells")} below ${ring("this cell")} are all
                it could rest on, and neither is a shaded brick
              `,
              move: say`it must stay clear`,
            },
          ],
        },
      }),
    ),
    rule(
      {
        id: "overcount",
        tier: "Easy",
        for: from({ k: allCells })
          .let(({ k }) => ({ n: numberClue.at(k) }))
          .where(({ n }) => n.ge(0)),
      },
      ({ k, n }) => ({
        conclude: all(
          shaded(k).le(n),
          any(
            shaded(k).lt(n),
            from({ c: around(k) })
              .where(({ c }) => not(known(c)))
              .every(({ c }) => place(c, 2)),
          ),
        ),
        says: told({ clue: k, value: n }, ({ clue, value }) => ({
          shown: "each",
          marks: { outline: setOf(k) },
          wordings: [
            {
              when: value.eq(0),
              look: say`
                ${outline(clue, "the outlined 0")} beside ${ring("this cell")} allows
                no shaded neighbors at all
              `,
              move: say`it must stay clear`,
            },
            {
              look: say`
                Shading ${ring("this cell")} would give ${outline(clue, say`the outlined ${value}`)}
                beside it more than its ${value} shaded ${plural(value, "neighbor", "neighbors")}
              `,
              move: say`it must stay clear`,
            },
          ],
        })),
      }),
    ),
  ],
});
