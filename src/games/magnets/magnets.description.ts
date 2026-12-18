import {
  adj4,
  at,
  cells,
  first,
  index,
  known,
  per,
  place,
  range,
  stretch,
  strike,
  v as vOf,
} from "../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { one, peer } from "../../language/kinds.ts";
import {
  marked,
  numeral,
  outline,
  plural,
  ring,
  say,
  stripes,
} from "../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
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
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 61 });
const h = parameter({ min: 2, max: 61 });
const holds = define((L: Term<"line">, d: Num) =>
  cells(L).count((c) =>
    any(
      call<"num">("value", c).eq(d),
      all(d.eq(2), cells(call<"region tile">("tile", c)).size.eq(1)),
    ),
  ),
);
const perName = name<never>("per");
const countClue: ClueKind<"line"> = clue({
  at: "line",
  per: [1, 3],
  value: range(0, cells(its.at).size),
  means: holds(its.at, perName).eq(its.v),
});
const others = define((c: Cell) =>
  cells(call<"region tile">("tile", c)).where((p) => p.ne(c)),
);
const both = define(
  (L: Term<"line">): Bool => all(countClue.at(L, 1).ge(0), countClue.at(L, 3).ge(0)),
);
const twos = define(
  (L: Term<"line">): Term<"num"> =>
    cells(L).size.minus(countClue.at(L, 1)).minus(countClue.at(L, 3)),
);
const shownDef = define(
  (L: Term<"line">): Term<SetOf<"clue line">> =>
    clues(countClue).where((q) => at(q).eq(L)),
);
const inMagnet = define((L: Term<"line">, c: Cell) =>
  all(
    not(known(c)),
    num(2).notIn(call<SetOf<"num">>("cand", c)),
    others(c).some((p) =>
      all(p.in(cells(L)), not(known(p)), num(2).notIn(call<SetOf<"num">>("cand", p))),
    ),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const trueName = name<"bool">("true");
const rows = name<SetOf<"line">>("rows");
const cols = name<SetOf<"line">>("cols");
const dealt = name<never>("dealt");
const cName = name<never>("c");
const dName = name<never>("d");

export default game({
  game: "magnets",
  catalog: {
    name: "Magnets",
    description: "Magnet-placing puzzle",
    objective: "Place magnets to satisfy the clues and avoid like poles touching.",
    collection: "original",
    family: "objects",
    similar: "Magnete",
  },
  help: {
    rules: `Each tile covers two squares. Fill each one with either a magnet
(consisting of a + and − pole) or a neutral tile (green).

The clues are the numbers round the grid. The number of + poles in
each row and column must match the clues along the top and left; the
number of − poles must match the clues along the bottom and right. Two + poles may not be
orthogonally adjacent to each other, and similarly two − poles.`,
    controls: `Click a tile to make it a magnet with its + in the end you click; click
again to turn it round, and a third time to empty it. Right-click a tile
to make it neutral; right-click again for a ? mark, saying it is a magnet
but you don't yet know which way round, and once more to empty it. Keep
the button down and drag to do the same to each tile you pass over that
held what the first one did.

A tile marked ? that lies along a row or column brings exactly one +
and one − to that line, whichever way round it turns out, so it
counts toward both of the line's numbers.

Press **Marks** below the grid, or Enter, to make clicks select a square
instead, and the +, neutral and − buttons then add or remove that
value as a pencil mark in it, a value you think the square might hold.
Press **Marks** again to go back. {{sticky-pencil}} {{mark-all}} A
square's pencil marks are the values it can still hold, so **Check &
save** flags a set of marks that leaves out the square's real value. A ?
is a square's neutral mark crossed out at both ends of its tile.

{{done-clues}}

With the keyboard, the arrow keys move the selection around the grid.
The keys 1, 2 and 3 place +, neutral and − in the selected square, and
0, Space, Backspace and Delete clear it. Shift or Ctrl with an arrow key
marks the number at that end of the selected square's row or column as
done.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons
only from the numbers, your tiles and your pencil marks, so it carries on
from wherever you are, as long as none of your tiles is wrong and no
square's pencil marks leave out its real value; if one does, it asks you
to fix the highlighted mistakes first.

${hintMarks}

A ? counts as a square whose neutral mark is crossed out, so a step that
says a tile must be a magnet but not which way round asks for one:
right-click the tile until the ? shows. Since a ? tile lying along a line
brings one + and one − to it, the hint counts it toward both of the
line's numbers.

A few ideas are worth learning by name:

* **Like poles repel.** A pole can't go beside the same pole, so a tile
  whose two ends both touch a + can't be a magnet at all.
* **A full line.** Once a row has all its +s, no other square in it can
  be +.
* **No room to spare.** When a line needs as many more of a pole as it
  has squares that can still take one, each of them takes it; when it
  needs one from every tile still open along it, none of them is neutral.
* **The odd gap.** When a line's empty squares must all hold poles, they
  alternate. If the line needs one more + than −, the extra + comes from
  its one odd-length gap, which must start with +.`,
    callouts: [
      rule(
        { for: from({ c: allCells }).where(({ c }) => call<"num">("value", c).eq(1)) },
        ({ c }) => ({
          marks: { outline: { magnet: cells(call<"region tile">("tile", c)) } },
          says: say`
            ${outline(marked("magnet"), "a magnet")} has + at one end and − at
            the other
          `,
        }),
      ),
      rule(
        {
          for: from({ q: clues(countClue) })
            .let(({ q }) => ({ L: at(q) }))
            .let(({ L }) => ({
              S: cells(L).where((c) => call<"num">("value", c).eq(1)),
            }))
            .where(({ q, L, S }) => all(per(q).eq(1), L.in(rows), S.size.gt(0))),
        },
        ({ S }) => ({
          marks: { outline: { plus: S } },
          says: say`
            the number at the left of a row counts ${outline(marked("plus"), "its + poles")},
            and the number at its right counts its − poles
          `,
        }),
      ),
    ],
  },
  words: { cell: "square", value: "value", be: "be", note: "mark" },
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, regions: { tile: dealt }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 4).where((d) =>
        d.eq(4).eq(cells(call<"region tile">("tile", cName)).size.eq(1)),
      ),
    },
  },
  marks: { cand: { sort: "cell", notation: "set of range(1, 4)" } },
  define: { others, holds, both, twos, shown: shownDef, inMagnet },
  shape: [
    allCells.every((c) => cells(call<"region tile">("tile", c)).size.le(2)),
    from({ c: allCells })
      .in(({ c }) => ({ p: others(c) }))
      .every(({ c, p }) =>
        call<"num">("value", p).eq(num(4).minus(call<"num">("value", c))),
      ),
    from({ c: allCells })
      .where(({ c }) =>
        any(call<"num">("value", c).eq(1), call<"num">("value", c).eq(3)),
      )
      .in(({ c }) => ({ p: adj4(c) }))
      .every(({ c, p }) => call<"num">("value", p).ne(call<"num">("value", c))),
  ],
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {
      pictures: {
        paint: { 1: "plus", 2: "neutral", 3: "minus" },
        names: { 1: "+", 2: "neutral", 3: "−" },
      },
    },
    given: { 4: { glyph: " * ", paint: "neutral" } },
    click: {
      primary: [1, 3],
      secondary: [2],
      strike: { button: "secondary", value: 2, glyph: "?" },
    },
    whole: { part: "tile", others: num(4).minus(dName) },
    ends: { start: [1], end: [3] },
    done: { count: "number" },
    boards: ["5x6", "7x8", "9x10"],
    default: "5x6S",
    defaultTier: "Normal",
    variants: [
      { board: "5x6", with: ["stripClues"], tier: "Normal" },
      { board: "7x8", with: ["stripClues"], tier: "Normal" },
      { board: "9x10", with: ["stripClues"], tier: "Normal" },
    ],
    bounds: {
      longer: { min: 3 },
      tiers: { Normal: { longer: { min: 5 }, none: ["3x6"] } },
    },
    hintMarks: {
      ring: "the square the step decides, or whose notes it crosses out.",
      strike: "the notes the step crosses out.",
      outline:
        "what the step reasons from: the numbers it reads, the poles a square would touch, or the tile ends that give a line its poles.",
      stripes: "the row or column the step is about.",
    },
  },
  deal: {
    tiles: "a random tiling, a square left alone where the area is odd",
    answer:
      "a tenth of the squares neutral, at most five, then a + wherever one fits, else a −",
    count: "every number, or as many hidden as the board stays at its tier where asked",
    tier: "one of the tiers",
    divide: { partition: "tile", dominoes: true },
    sample: {
      build: {
        value: 2,
        count: from({ x: range(0, 10) })
          .where(({ x }) =>
            all(num(10).times(x).le(w.times(h)), any(w.times(h).le(100), x.le(5))),
          )
          .max(({ x }) => x),
        prefer: [1, 3, 2],
      },
    },
    hide: { count: { when: "stripClues" } },
  },
  settings: {
    stripClues: {
      kind: "flag",
      after: "tier",
      letter: "S",
      kw: "strip-clues",
      name: "Strip clues",
      doc: "Remove numbers from around the edge, one at a time, for as long as the puzzle still has only one solution at its difficulty. Some rows and columns then have no number for + or − at all.",
      words: "strip clues",
    },
  },
  id: [
    {
      numbers: "count",
      alphabet: true,
      byValue: true,
      order: "columns",
      hidden: ".",
      closed: true,
    },
    { pairs: "tile" },
  ],
  tiers: ["Easy", "Normal"],
  tierLetters: "et",
  names: {
    dup: "a placed pole's neighbors",
    single: "the only value left in a square",
    regionsFull: "every other value ruled out",
    pair: "the other end of a placed tile",
    tile: "what a tile's other end can't be",
    full: "a line with all of a pole",
    room: "a line with just enough room for a pole",
    fullNeutral: "a line with all its neutral squares",
    roomNeutral: "a line with just enough room for its neutral squares",
    oddGap: "the odd gap",
    marked: "magnets already counted in a line",
    oneNeutral: "room for just one more neutral",
    everyTile: "a pole needed from every tile",
    onlyEnd: "the only end that can give a pole",
  },
  techniques: [
    rule(
      {
        id: "pair",
        on: "place",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => known(c))
          .in(({ c }) => ({ p: others(c) }))
          .where(({ p }) => not(known(p))),
      },
      ({ c, p }) => ({
        conclude: place(p, num(4).minus(call<"num">("value", c))),
        says: told(
          { n: call<"num">("value", c), e: num(4).minus(call<"num">("value", c)) },
          ({ n, e }) => ({
            marks: { outline: setOf(c) },
            look: say`${outline("The other end")} of ${ring()}'s tile holds ${n}`,
            move: say`it must be ${e}`,
          }),
        ),
      }),
    ),
    peer.placed({
      as: "repel",
      tier: "Easy",
      rung: "dup",
      with: ({ c, n }) => ({
        peer: from({ p: adj4(c) }).where(({ p }) =>
          all(any(n.eq(1), n.eq(3)), not(known(p)), p.notIn(others(c))),
        ),
      }),
    }),
    rule(
      {
        id: "tile",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => not(known(c)))
          .in(({ c }) => ({ p: others(c) }))
          .where(({ p }) => not(known(p)))
          .in(() => ({ d: range(1, 3) }))
          .where(({ c, p, d }) =>
            all(
              d.notIn(call<SetOf<"num">>("cand", c)),
              num(4).minus(d).in(call<SetOf<"num">>("cand", p)),
            ),
          ),
      },
      ({ c, p, d }) => ({
        conclude: strike(p, num(4).minus(d)),
        says: {
          terms: { d, e: num(4).minus(d) },
          marks: { outline: setOf(c) },
          wordings: [
            {
              when: d.eq(2),
              look: say`
                ${outline("The other end")} of ${ring()}'s tile can't be neutral, so
                the tile is a magnet
              `,
            },
            {
              look: say`${outline("The other end")} of ${ring()}'s tile can't be ${d}`,
            },
          ],
        },
      }),
    ),
    one.cell({
      as: "single",
      tier: "Easy",
      with: ({ c, U }) => ({
        square: trueName,
        move: any(known(c), place(c, first(U))),
      }),
    }),
    rule(
      {
        id: "full",
        tier: "Easy",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .where(({ L, d, v }) => holds(L, d).ge(v)),
      },
      ({ q, L, d, v }) => ({
        conclude: all(
          holds(L, d).eq(v),
          from({ c: cells(L) })
            .where(({ c }) => not(known(c)))
            .every(({ c }) => strike(c, d)),
        ),
        says: {
          terms: { d, v, q },
          shown: "value",
          marks: {
            stripes: cells(L),
            outline: cells(L).where((c) =>
              all(known(c), call<"num">("value", c).eq(d)),
            ),
          },
          wordings: [
            {
              when: v.eq(0),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} must hold ${outline(q, say`no ${d}`)}
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} already holds ${outline(q, say`all ${numeral(v)} of its ${d}s`)}
              `,
            },
          ],
        },
      }),
    ),
    rule(
      {
        id: "fullNeutral",
        tier: "Easy",
        for: from({ L: cols.plus(rows) })
          .where(({ L }) => both(L))
          .let(({ L }) => ({ v: twos(L) }))
          .where(({ L, v }) => holds(L, 2).ge(v)),
      },
      ({ L, v }) => ({
        conclude: all(
          holds(L, 2).eq(v),
          from({ c: cells(L) })
            .where(({ c }) => not(known(c)))
            .every(({ c }) => strike(c, 2)),
        ),
        says: told({ v, Q: shownDef(L) }, ({ Q }) => ({
          shown: "value",
          marks: { stripes: cells(L) },
          wordings: [
            {
              when: v.eq(0),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)}'s ${outline(Q, "numbers")}
                leave no room for a neutral square
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)}'s ${outline(Q, "numbers")}
                leave room for ${numeral(v)} neutral ${plural(v, "square", "squares")},
                and it holds them all
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "room",
        tier: "Easy",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .where(({ L, d, v }) => v.gt(holds(L, d)))
          .let(({ L, d }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), d.in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, d, v, O }) => O.size.le(v.minus(holds(L, d)))),
      },
      ({ q, L, d, v, O }) => ({
        conclude: all(
          O.size.eq(v.minus(holds(L, d))),
          O.every((c) => place(c, d)),
        ),
        says: told({ d, q, need: v.minus(holds(L, d)) }, ({ need }) => ({
          shown: "legs",
          marks: { stripes: cells(L), outline: O },
          again: stripes(say`the same striped ${name<never>("unit")}`),
          later: say`${ring()} must be ${d} too`,
          move: say`${ring()} must be ${d}`,
          wordings: [
            {
              when: O.size.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`one more ${d}`)},
                and only ${ring()} can still take one
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`${numeral(need)} more ${d}s`)},
                and only ${outline("the outlined squares")} can still take one
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "roomNeutral",
        tier: "Easy",
        for: from({ L: cols.plus(rows) })
          .where(({ L }) => both(L))
          .let(({ L }) => ({ v: twos(L) }))
          .where(({ L, v }) => v.gt(holds(L, 2)))
          .let(({ L }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), num(2).in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .where(({ L, v, O }) => O.size.le(v.minus(holds(L, 2)))),
      },
      ({ L, v, O }) => ({
        conclude: all(
          O.size.eq(v.minus(holds(L, 2))),
          O.every((c) => place(c, 2)),
        ),
        says: told({ Q: shownDef(L), need: v.minus(holds(L, 2)) }, ({ Q, need }) => ({
          shown: "legs",
          marks: { stripes: cells(L), outline: O },
          again: stripes(say`the same striped ${name<never>("unit")}`),
          later: say`${ring()} must be neutral too`,
          move: say`${ring()} must be neutral`,
          wordings: [
            {
              when: O.size.eq(1),
              look: say`
                Only ${ring()} in ${stripes(say`this ${name<never>("unit")}`)} can
                take the last neutral square ${outline(Q, "its numbers")} leave
              `,
              move: say`it must be neutral`,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${numeral(need)}
                more neutral squares by ${outline(Q, "its numbers")}, all of ${outline("the outlined ones")}
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "oddGap",
        tier: "Easy",
        for: from({ L: cols.plus(rows) })
          .where(({ L }) => all(both(L), holds(L, 2).eq(twos(L))))
          .in(() => ({ d: setOf<"num">(1, 3) }))
          .where(({ L, d }) =>
            countClue
              .at(L, d)
              .minus(holds(L, d))
              .eq(
                countClue
                  .at(L, num(4).minus(d))
                  .minus(holds(L, num(4).minus(d)))
                  .plus(1),
              ),
          )
          .let(({ L }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), cells(call<"region tile">("tile", c)).size.eq(2)),
            ),
          }))
          .let(({ L, O }) => ({
            S: O.where((c) =>
              all(index(c, stretch(L, c, O)).eq(0), stretch(L, c, O).size.mod(2).eq(1)),
            ),
          }))
          .where(({ S }) => S.size.eq(1)),
      },
      ({ L, d, O, S }) => ({
        conclude: place(first(S), d),
        says: told({ d, Q: shownDef(L) }, ({ Q }) => ({
          marks: { stripes: cells(L), outline: stretch(L, first(S), O) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)}'s open squares
            alternate, ${outline(Q, "its numbers")} asking an extra ${d}
          `,
          move: say`${ring()} must be ${d}, starting ${outline("its odd gap")}`,
        })),
      }),
    ),
    rule(
      {
        id: "marked",
        tier: "Normal",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .let(({ L }) => ({ M: cells(L).where((c) => inMagnet(L, c)) }))
          .where(({ L, d, v, M }) =>
            all(
              M.size.gt(0),
              num(2)
                .times(v.minus(holds(L, d)))
                .eq(M.size),
            ),
          ),
      },
      ({ q, L, d, M }) => ({
        conclude: from({ c: cells(L) })
          .where(({ c }) => all(not(known(c)), c.notIn(M)))
          .every(({ c }) => strike(c, d)),
        says: {
          terms: { d, q },
          shown: "value",
          marks: { stripes: cells(L), outline: M },
          look: say`
            ${outline("The outlined magnets")} along ${stripes(say`this ${name<never>("unit")}`)}
            bring it ${outline(q, say`all its missing ${d}s`)}
          `,
        },
      }),
    ),
    rule(
      {
        id: "oneNeutral",
        tier: "Normal",
        for: from({ L: cols.plus(rows) }).where(({ L }) =>
          all(both(L), holds(L, 2).plus(1).eq(twos(L))),
        ),
      },
      ({ L }) => ({
        conclude: from({ c: cells(L) })
          .where(({ c }) => not(known(c)))
          .in(({ c }) => ({ p: others(c) }))
          .where(({ p }) => all(p.in(cells(L)), not(known(p))))
          .every(({ c }) => strike(c, 2)),
        says: told({ Q: shownDef(L) }, ({ Q }) => ({
          marks: { stripes: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)}'s ${outline(Q, "numbers")}
            leave room for one more neutral square, too few for a tile
          `,
        })),
      }),
    ),
    rule(
      {
        id: "everyTile",
        tier: "Normal",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .let(({ L }) => ({
            T: from({ c: cells(L) })
              .where(({ c }) => not(known(c)))
              .set(({ c }) => call<"region tile">("tile", c)),
          }))
          .where(({ L, d, v, T }) =>
            all(T.size.gt(0), v.minus(holds(L, d)).eq(T.size)),
          ),
      },
      ({ q, L, d, T }) => ({
        conclude: from({ c: cells(L) })
          .where(({ c }) => not(known(c)))
          .every(({ c }) => strike(c, 2)),
        says: told({ d, q, n: T.size }, ({ n }) => ({
          marks: { stripes: cells(L) },
          wordings: [
            {
              when: n.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`one more ${d}`)}
                from its one open tile
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`${numeral(n)} more ${d}s`)}
                from its ${numeral(n)} open tiles, one from each
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "onlyEnd",
        tier: "Normal",
        for: from({ q: clues(countClue) })
          .let(({ q }) => ({ L: at(q) }))
          .let(({ q }) => ({ d: per(q) }))
          .let(({ q }) => ({ v: vOf(q) }))
          .let(({ L, d }) => ({
            O: cells(L).where((c) =>
              all(not(known(c)), d.in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .let(({ O }) => ({ T: O.map((c) => call<"region tile">("tile", c)) }))
          .where(({ L, d, v, T }) =>
            all(T.size.gt(0), v.minus(holds(L, d)).eq(T.size)),
          ),
      },
      ({ q, L, d, O, T }) => ({
        conclude: from({ c: O })
          .where(({ c }) => not(others(c).some((p) => p.in(O))))
          .every(({ c }) => place(c, d)),
        says: told({ d, q, n: T.size }, ({ n }) => ({
          shown: "legs",
          marks: { stripes: cells(L), outline: O },
          again: stripes(say`the same striped ${name<never>("unit")}`),
          move: say`${ring()} must be ${d}, its tile's only end that can`,
          later: say`${ring()} must be ${d} too`,
          wordings: [
            {
              when: n.eq(1),
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`one more ${d}`)},
                and only ${outline("one tile")} can give it
              `,
            },
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} needs ${outline(q, say`${numeral(n)} more ${d}s`)},
                one from each of ${outline(say`${numeral(n)} tiles`)}
              `,
            },
          ],
        })),
      }),
    ),
  ],
  steps: {
    clean: {
      ring: "cell",
      move: say`any pole already beside it, and what its tile's other end rules out`,
    },
    note: told({ vs: "values", unruled: "flag" }, ({ vs, unruled }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`Nothing rules a value out of ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "is", "are")} still possible in ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`neighbors` },
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other value is ruled out of ${ring()}`,
      move: say`it must be ${n}`,
    })),
  },
});
