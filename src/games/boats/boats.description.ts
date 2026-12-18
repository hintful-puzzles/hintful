import {
  adj4,
  adj8,
  cells,
  col,
  first,
  index,
  known,
  nth,
  place,
  range,
  row as rowOf,
  step,
  stretch,
  x as xOf,
  y as yOf,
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
import { controls, hintMarks } from "../../language/help.ts";
import { count, peer } from "../../language/kinds.ts";
import {
  broke,
  firstFit,
  has,
  marked,
  outline,
  plural,
  ring,
  say,
  stripes,
  when,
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
  withPlace,
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 99 });
const h = parameter({ min: 2, max: 99 });
const ships = define((S: Term<SetOf<"cell">>) =>
  S.count((c) => call<"num">("value", c).eq(1)),
);
const nClue: ClueKind<"line"> = clue({
  at: "line",
  value: range(0, cells(its.at).size),
  means: ships(cells(its.at)).eq(its.v),
});
const none = name<never>("none");
const shipDef = define((x: Cell) => all(x.ne(none), call<"num">("value", x).eq(1)));
const segClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(2, 9),
  means: any(
    all(its.v.eq(2), call<"num">("value", its.at).eq(2)),
    all(
      its.v.gt(2),
      call<"num">("value", its.at).eq(1),
      any(
        its.v.eq(3),
        all(its.v.eq(4), shipDef(step(its.at, 2)), not(shipDef(step(its.at, 1)))),
        all(its.v.eq(5), shipDef(step(its.at, 1)), not(shipDef(step(its.at, 2)))),
        all(
          its.v.eq(6),
          any(
            all(shipDef(step(its.at, 1)), shipDef(step(its.at, 2))),
            all(shipDef(step(its.at, 3)), shipDef(step(its.at, 4))),
          ),
        ),
        all(its.v.eq(7), shipDef(step(its.at, 4)), not(shipDef(step(its.at, 3)))),
        all(its.v.eq(8), shipDef(step(its.at, 3)), not(shipDef(step(its.at, 4)))),
        all(its.v.eq(9), not(adj4(its.at).some((x) => call<"num">("value", x).eq(1)))),
      ),
    ),
  ),
});
const shipsOf = define((L: Term<"line">) =>
  cells(L).where((x) => call<"num">("value", x).eq(1)),
);
const rowPart = define((c: Cell) => stretch(rowOf(c), c, shipsOf(rowOf(c))));
const colPart = define((c: Cell) => stretch(col(c), c, shipsOf(col(c))));
const boat = define((c: Cell) => rowPart(c).plus(colPart(c)));
const head = define((c: Cell) =>
  all(
    call<"num">("value", c).eq(1),
    not(shipDef(step(c, 1))),
    not(shipDef(step(c, 3))),
  ),
);
const lines = name<SetOf<"line">>("lines");
const allCells = name<SetOf<"cell">>("cells");
const kName = name<never>("k");
const fleetClue: ClueKind<"board"> = clue({
  at: "board",
  fields: {
    length: {
      value: range(
        1,
        lines.max((L) => cells(L).size),
      ),
    },
    boats: { value: range(0, allCells.size) },
  },
  means: allCells
    .count((c) => all(head(c), boat(c).size.eq(call<"num">("length", kName))))
    .eq(call<"num">("boats", kName)),
});
const wet = define((x: Cell) => any(x.eq(none), call<"num">("value", x).eq(2)));
const open = define((S: Term<SetOf<"cell">>) => S.where((c) => not(known(c))));
const closed = define((c: Cell) =>
  from({})
    .let(() => ({ G: boat(c) }))
    .in(({ G }) => ({ x: G }))
    .in(({ x }) => ({ y: adj4(x) }))
    .where(({ G, y }) =>
      all(
        y.notIn(G),
        any(rowPart(c).size.eq(1), y.in(cells(rowOf(c)))),
        any(colPart(c).size.eq(1), y.in(cells(col(c)))),
      ),
    )
    .every(({ y }) => call<"num">("value", y).eq(2)),
);
const done = define((m: Num) =>
  allCells.count((c) => all(head(c), boat(c).size.eq(m), closed(c))),
);
const full = define(
  (m: Num): Bool =>
    from({ k: clues(fleetClue) })
      .where(({ k }) => call<"num">("length", k).eq(m))
      .every(({ k }) => call<"num">("boats", k).le(done(m))),
);
const total = define(
  clues(fleetClue).sum((k) => call<"num">("length", k).times(call<"num">("boats", k))),
);
const longest = define(
  from({ k: clues(fleetClue) })
    .where(({ k }) => call<"num">("boats", k).gt(0))
    .max(({ k }) => call<"num">("length", k)),
);
const top = define(
  from({ k: clues(fleetClue) })
    .where(({ k }) => call<"num">("boats", k).gt(done(call<"num">("length", k))))
    .max(({ k }) => call<"num">("length", k)),
);
const boatsOf = define(
  (m: Num): Term<"num"> =>
    from({ k: clues(fleetClue) })
      .where(({ k }) => call<"num">("length", k).eq(m))
      .sum(({ k }) => call<"num">("boats", k)),
);
const vert = define((L: Term<"line">) =>
  xOf(nth(cells(L), 0)).eq(xOf(nth(cells(L), 1))),
);
const par = define((L: Term<"line">) =>
  lines.where((M) => all(M.ne(L), vert(M).eq(vert(L)))),
);
const rec = define(
  (L: Term<"line">): Term<"num"> =>
    from({ K: setOf(L) })
      .where(({ K }) =>
        all(
          nClue.at(K).lt(0),
          par(K).every((M) => any(nClue.at(M).ge(0), open(cells(M)).size.eq(0))),
        ),
      )
      .max(({ K }) =>
        total
          .minus(
            from({ M: par(K) })
              .where(({ M }) => nClue.at(M).ge(0))
              .sum(({ M }) => nClue.at(M)),
          )
          .minus(
            from({ M: par(K) })
              .where(({ M }) => nClue.at(M).lt(0))
              .sum(({ M }) => ships(cells(M))),
          ),
      ),
);
const numDef = define(
  (L: Term<"line">): Term<"num"> => nClue.at(L).plus(rec(L)).plus(1),
);
const roomDef = define((L: Term<"line">, v: Num) =>
  cells(L)
    .size.minus(v)
    .minus(cells(L).count((c) => call<"num">("value", c).eq(2))),
);
const crossingDef = define((L: Term<"line">, c: Cell) =>
  setOf(rowOf(c), col(c)).the((M) => M.ne(L)),
);
const run = define((L: Term<"line">, c: Cell) =>
  stretch(
    L,
    c,
    cells(L).where((x) => call<"num">("value", x).ne(2)),
  ),
);
const starts = define((L: Term<"line">, c: Cell) =>
  all(
    call<"num">("value", c).ne(2),
    not(
      from({ p: adj4(c) })
        .where(({ p }) =>
          all(
            p.in(cells(L)),
            xOf(p)
              .plus(yOf(p))
              .lt(xOf(c).plus(yOf(c))),
          ),
        )
        .some(({ p }) => call<"num">("value", p).ne(2)),
    ),
  ),
);
const fits = define(
  (L: Term<"line">, R: Term<SetOf<"cell">>, m: Num): Bool =>
    all(
      ships(R).lt(R.size),
      R.size.ge(m),
      any(
        nClue.at(L).lt(0),
        nClue
          .at(L)
          .minus(ships(cells(L)))
          .plus(ships(R))
          .ge(m),
      ),
    ),
);
const taking = define((m: Num) =>
  from({ K: lines })
    .in(({ K }) => ({ d: cells(K) }))
    .where(({ K, d }) => all(starts(K, d), fits(K, run(K, d), m)))
    .count(),
);
const wide = define((m: Num) =>
  from({ K: lines })
    .in(({ K }) => ({ d: cells(K) }))
    .where(({ K, d }) => starts(K, d))
    .let(({ K, d }) => ({ R: run(K, d) }))
    .where(({ K, R }) => fits(K, R, m))
    .some(({ R }) => R.size.ge(num(2).times(m).plus(1))),
);
const touching = define((a: Cell) =>
  all(
    call<"num">("value", a).eq(1),
    from({ b: adj8(a) })
      .where(({ b }) => b.notIn(adj4(a)))
      .some(({ b }) => call<"num">("value", b).eq(1)),
  ),
);
const lineCount = define((L: Term<"line">) =>
  from({})
    .let(() => ({ v: numDef(L) }))
    .where(({ v }) => v.ge(0))
    .some(({ v }) =>
      any(
        ships(cells(L)).gt(v),
        cells(L)
          .count((x) => call<"num">("value", x).ne(2))
          .lt(v),
      ),
    ),
);
const fleetCount = define((S: Term<SetOf<"cell">>) =>
  any(ships(S).gt(total), S.count((x) => call<"num">("value", x).ne(2)).lt(total)),
);
const overlong = define((a: Cell, T: Num) =>
  any(rowPart(a).size.gt(T), colPart(a).size.gt(T)),
);
const extra = define((m: Num) => done(m).gt(boatsOf(m)));
const breaks = define((H: Term<SetOf<"cell">>, W: Term<SetOf<"cell">>, T: Num) =>
  any(
    H.some((a) => touching(a)),
    from({ a: H.plus(W) })
      .in(({ a }) => ({ M: setOf(rowOf(a), col(a)) }))
      .set(({ M }) => M)
      .some((L) => lineCount(L)),
    fleetCount(allCells),
    H.some((a) => overlong(a, T)),
    range(1, T).some((m) => extra(m)),
  ),
);
const tried = define((H: Term<SetOf<"cell">>, W: Term<SetOf<"cell">>, T: Num) =>
  withPlace(W, 2, withPlace(H, 1, breaks(H, W, T))),
);
const broken = define((H: Term<SetOf<"cell">>, W: Term<SetOf<"cell">>, T: Num) =>
  tried(
    H,
    W.plus(
      from({ a: H })
        .in(({ a }) => ({ d: adj8(a) }))
        .where(({ a, d }) => all(d.notIn(adj4(a)), not(known(d))))
        .set(({ d }) => d),
    ),
    T,
  ),
);
const rest = define((L: Term<"line">, c: Cell) =>
  cells(L).where((x) => all(x.ne(c), not(known(x)))),
);
const clueGroup = () =>
  from({ L: lines })
    .let(({ L }) => ({ v: nClue.at(L) }))
    .where(({ v }) => v.ge(0));
const vName = name<never>("v");
const cName = name<never>("c");
const pName = name<never>("p");
const aName = name<never>("a");
const bName = name<never>("b");
const GName = name<never>("G");
const mName = name<never>("m");
const LName = name<never>("L");
const MName = name<never>("M");
const RName = name<never>("R");
const leftName = name<never>("left");
const OName = name<never>("O");
const rName = name<never>("r");
const tName = name<never>("t");
const jName = name<never>("j");
const KName = name<never>("K");
const deducedName = name<never>("deduced");
const middleName = name<never>("middle");
const HName = name<never>("H");
const falseName = name<"bool">("false");
const WName = name<never>("W");
const trueName = name<"bool">("true");

export default game({
  game: "boats",
  catalog: {
    name: "Boats",
    aliases: ["Battleships"],
    description: "Boat-placing puzzle",
    objective: "Find the fleet in the grid.",
    collection: "unreleased",
    family: "objects",
    similar: "Battleships Solitaire, Bimaru, Marinespiel",
  },
  help: {
    rules: `You're given a grid, and a list of boats which must be located inside that grid. Boats can be rotated. Two boats cannot be horizontally, vertically or diagonally adjacent.

The numbers on the side indicate the amount of squares inside that row or column which are occupied by a boat.

Some boat segments are given (corner pieces, centers, or single-length boats), along with their orientation. A given segment sits on a lighter square, and cannot be changed.`,
    controls: `${controls}

Unknown boat segments are represented by a small rectangle, and will automatically change into the correct shape when the surrounding squares are filled in.

Water you mark shows a cross, and water the puzzle gives shows waves. Hold Shift while moving the cursor to mark the empty squares it passes over as water, or Ctrl to turn boat segments it passes over into water as well.`,
    sections: [
      {
        heading: "The list of boats",
        body: "At the bottom of the puzzle is a list of every boat that must be placed in the grid. When a boat is found, it is automatically crossed off of this list. Make sure a boat is surrounded by water on all sides, to indicate that it cannot possibly grow any further.",
      },
    ],
    origins: `This puzzle is best known as *Battleships*.

More information: https://www.janko.at/Raetsel/Battleships/index.htm`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons from the numbers, the given segments and the boat segments and water you have placed, so it carries on from wherever you are, as long as none of them is wrong; if one is, it asks you to fix the highlighted mistakes first.

${hintMarks}

Boats never touch, not even at a corner, so a step that places a boat segment also shows the water that has to go round it. That water is part of the same step, and the sentence names it without saying why each time. A *free* square, in the hint's words, is one still empty: neither a boat segment nor water. A *run* is a stretch of free squares in a row or column that a boat could lie along.

With **Remove numbers** on, some rows and columns have no number. When a step needs one anyway, it first says what that hidden number can only be.

A few ideas are worth learning by name:

* **A given end shows its boat's direction.** A boat's top end must continue downward and have water above it; a middle segment runs through, one way or the other.
* **A full row is finished.** Once a row has as many boat segments as its number, everything else in it is water; once its free squares are exactly as many as it still needs, they are all boat segments.
* **The fleet list counts too.** When every boat of some size is already placed, a square that would make another one, or make a boat longer than the largest still missing, must be water. And an unfinished boat that has reached that size can't stop there: it must continue into the next square.
* On harder boards, **if this square were its row's last water**: where a row or column needs exactly one more water or boat square, the hint tries a square as that last one, the rest of the line the other, and shows which rule that would break, such as a column that could no longer reach its number.`,
    callouts: [
      rule(
        {
          for: from({ c: allCells })
            .where(({ c }) => all(head(c), boat(c).size.gt(1)))
            .let(({ c }) => ({ B: boat(c) })),
        },
        ({ B }) => ({
          marks: {
            outline: { boat: B },
            stripes: {
              water: from({ x: B })
                .in(({ x }) => ({ p: adj8(x) }))
                .set(({ p }) => p)
                .minus(B),
            },
          },
          says: say`
            ${outline(marked("boat"), "a boat")} has ${stripes(marked("water"), "water all around it")},
            even at its corners
          `,
        }),
      ),
      rule(
        { for: from({ L: lines }).where(({ L }) => nClue.at(L).gt(0)) },
        ({ L }) => ({
          marks: { outline: { ships: shipsOf(L) }, stripes: { line: cells(L) } },
          says: say`
            the number beside ${stripes(marked("line"), "a row or column")}
            counts ${outline(marked("ships"), "its boat squares")}
          `,
        }),
      ),
    ],
  },
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 2).where((d) =>
        any(segClue.at(cName).lt(2), d.eq(2).eq(segClue.at(cName).eq(2))),
      ),
    },
  },
  define: {
    ship: shipDef,
    wet,
    open,
    ships,
    shipsOf,
    rowPart,
    colPart,
    boat,
    head,
    closed,
    done,
    full,
    total,
    longest,
    top,
    boatsOf,
    vert,
    par,
    rec,
    num: numDef,
    room: roomDef,
    crossing: crossingDef,
    run,
    starts,
    fits,
    taking,
    wide,
    broken,
    tried,
    breaks,
    rest,
  },
  breaks: {
    touching: {
      when: touching,
      terms: {
        corner: setOf(name<never>("a")).plus(
          adj8(name<never>("a")).where((b) =>
            all(b.notIn(adj4(name<never>("a"))), call<"num">("value", b).eq(1)),
          ),
        ),
      },
      look: say`
        two boats would end up touching ${outline(marked("corner"), "corner to corner (outlined)")}
      `,
    },
    lineCount: {
      when: lineCount,
      terms: {
        line: cells(name<never>("L")),
        across: not(vert(name<never>("L"))),
        over: ships(cells(name<never>("L"))).gt(numDef(name<never>("L"))),
        reach: numDef(name<never>("L")),
      },
      look: say`
        ${stripes(
          marked("line"),
          say`the striped ${when(name<never>("across"), "row", "column")}`,
        )} ${when(
          name<never>("over"),
          say`would have more than its ${name<never>("reach")} boat squares`,
          say`couldn't reach its ${name<never>("reach")}`,
        )}
      `,
    },
    fleetCount: {
      when: fleetCount,
      terms: {
        many: ships(name<never>("S")).gt(total),
        afloat: name<never>("S").where((x) => call<"num">("value", x).eq(1)),
      },
      look: when(
        name<never>("many"),
        say`
          there would be more ${outline(marked("afloat"), "boat squares (outlined)")}
          than the whole fleet has
        `,
        say`
          the rest of the fleet would no longer fit beside ${outline(marked("afloat"), "these boats (outlined)")}
        `,
      ),
    },
    overlong: {
      when: overlong,
      terms: { long: boat(name<never>("a")) },
      look: say`
        ${outline(marked("long"), "the outlined boat")} would be longer than
        any in the fleet
      `,
    },
    extra: {
      when: extra,
      terms: {
        size: name<never>("m"),
        sized: from({ c: allCells })
          .where(({ c }) => all(head(c), boat(c).size.eq(name<never>("m")), closed(c)))
          .in(({ c }) => ({ x: boat(c) }))
          .set(({ x }) => x),
      },
      look: say`
        there would be more ${outline(
          marked("sized"),
          say`${name<never>("size")}-boats (outlined)`,
        )} than the fleet has
      `,
    },
  },
  shape: [
    from({ a: allCells })
      .where(({ a }) => call<"num">("value", a).eq(1))
      .every(({ a }) =>
        from({ b: adj8(a) })
          .where(({ b }) => b.notIn(adj4(a)))
          .every(({ b }) => call<"num">("value", b).ne(1)),
      ),
    from({ c: allCells })
      .where(({ c }) => head(c))
      .every(({ c }) =>
        clues(fleetClue).some((k) => call<"num">("length", k).eq(boat(c).size)),
      ),
    from({ k: clues(fleetClue) })
      .in(() => ({ j: clues(fleetClue) }))
      .where(({ k, j }) => j.ne(k))
      .every(({ k, j }) => call<"num">("length", j).ne(call<"num">("length", k))),
    allCells.count((c) => call<"num">("value", c).eq(1)).eq(total),
    allCells.every((c) =>
      all(rowPart(c).size.le(longest), colPart(c).size.le(longest)),
    ),
  ],
  clues: { n: nClue, seg: segClue, fleet: fleetClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "place a boat segment", key: "B", glyph: " # ", paint: "hull" },
      2: { does: "mark it as water", key: "W", glyph: " ~ ", paint: "sea" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    click: "cycle",
    shape: "seg",
    straight: true,
    boards: ["6x6f3", "7x9", "10x10"],
    default: "10x10",
    hintMarks: {
      ring: "the squares the step decides: a boat segment, or water.",
      outline:
        "what it reasons from: a given segment, or the boat segments a rule counts.",
      stripes:
        'the row or column the sentence calls "this row" or "this column", and its number.',
    },
  },
  deal: {
    answer:
      "the fleet, largest boat first, each in a stretch of the board that can take it, at random",
    n: "every number, or as many hidden as the board stays at its tier where asked",
    seg: "each square's shape, as many hidden as the board stays at its tier",
    tier: "one of the tiers",
    sample: { pieces: { value: 1, rest: 2 } },
    never: { seg: [3] },
    hide: { seg: null, n: { when: "stripClues" } },
  },
  settings: {
    fleet: {
      kind: "tally",
      letter: "f",
      size: {
        kw: "fleet",
        name: "Fleet size",
        doc: "The length of the longest boat.",
        max: 9,
        default: 4,
      },
      counts: {
        kw: "fleet-data",
        name: "Fleet configuration",
        doc: "How many boats of each length, the shortest first.",
      },
      single: "Easy",
    },
    stripClues: {
      kind: "flag",
      after: "tier",
      letter: "S",
      kw: "strip-clues",
      name: "Remove numbers",
      doc: "Hide some of the row and column numbers.",
      words: "with some numbers removed",
    },
  },
  id: [
    { numbers: "n", order: "columns", hidden: "-", closed: true },
    {
      codes: {
        W: "seg 2",
        V: "seg 3",
        T: "seg 4",
        B: "seg 5",
        C: "seg 6",
        L: "seg 7",
        R: "seg 8",
        S: "seg 9",
      },
      lastRun: false,
    },
  ],
  tierLetters: "enth",
  tiers: ["Easy", "Normal", "Tricky", "Hard"],
  names: {
    given: "a given segment's shape",
    near: "boats never touching",
    lineShips: "a line needing every free square",
    total: "the fleet filling every free square",
    center: "a middle segment's direction",
    extend: "a lone segment's one way on",
    lineWater: "a line with all its boat segments",
    isolated: "a square shut in by water",
    grow: "a boat that can't stop yet",
    onlyFit: "the only run a boat fits",
    centerRoom: "a middle segment with no room",
    tooLong: "a boat that would grow too long",
    shortRun: "one boat too many of a size",
    hidden: "a hidden number read from the fleet",
    onlyRuns: "the only runs a boat fits",
    shared: "a line with little water left",
    lastWater: "trying a line's last water",
    lastShip: "trying a line's last boat segment",
    centerTrial: "trying a middle segment's direction",
  },
  techniques: [
    rule(
      {
        id: "given",
        tier: "Easy",
        says: {
          terms: { shape: vName },
          marks: { outline: setOf(cName) },
          wordings: [
            {
              when: vName.eq(9),
              look: say`${outline("this given segment")} is a whole one-square boat`,
              move: say`
                ${ring(2, "the square beside it", "the squares beside it")} must be
                water
              `,
            },
            {
              when: all(vName.eq(4), shipDef(step(cName, 2))),
              look: say`${outline("this segment")} is a boat's top end`,
              follows: say`nothing can sit above it`,
              move: say`${ring(2, "that square")} must be water`,
            },
            {
              when: all(vName.eq(5), shipDef(step(cName, 1))),
              look: say`${outline("this segment")} is a boat's bottom end`,
              follows: say`nothing can sit below it`,
              move: say`${ring(2, "that square")} must be water`,
            },
            {
              when: all(vName.eq(7), shipDef(step(cName, 4))),
              look: say`${outline("this segment")} is a boat's left end`,
              follows: say`nothing can sit to its left`,
              move: say`${ring(2, "that square")} must be water`,
            },
            {
              when: all(vName.eq(8), shipDef(step(cName, 3))),
              look: say`${outline("this segment")} is a boat's right end`,
              follows: say`nothing can sit to its right`,
              move: say`${ring(2, "that square")} must be water`,
            },
            {
              when: vName.eq(4),
              look: say`${outline("this segment")} is a boat's top end`,
              move: say`
                its boat must continue into ${ring(1, "the square below it")}${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
            {
              when: vName.eq(5),
              look: say`${outline("this segment")} is a boat's bottom end`,
              move: say`
                its boat must continue into ${ring(1, "the square above it")}${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
            {
              when: vName.eq(7),
              look: say`${outline("this segment")} is a boat's left end`,
              move: say`
                its boat must continue into ${ring(1, "the square to its right")}${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
            {
              look: say`${outline("this segment")} is a boat's right end`,
              move: say`
                its boat must continue into ${ring(1, "the square to its left")}${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
          ],
        },
        for: from({ c: allCells })
          .let(({ c }) => ({ v: segClue.at(c) }))
          .where(({ v }) => v.ge(2)),
      },
      ({ c, v }) => ({
        conclude: all(
          v.eq(2).implies(place(c, 2)),
          v.gt(2).implies(place(c, 1)),
          v
            .eq(4)
            .implies(
              any(
                shipDef(step(c, 2)),
                all(step(c, 2).ne(none), not(known(step(c, 2))), place(step(c, 2), 1)),
              ),
            ),
          v
            .eq(4)
            .implies(
              any(wet(step(c, 1)), all(not(known(step(c, 1))), place(step(c, 1), 2))),
            ),
          v
            .eq(5)
            .implies(
              any(
                shipDef(step(c, 1)),
                all(step(c, 1).ne(none), not(known(step(c, 1))), place(step(c, 1), 1)),
              ),
            ),
          v
            .eq(5)
            .implies(
              any(wet(step(c, 2)), all(not(known(step(c, 2))), place(step(c, 2), 2))),
            ),
          v
            .eq(7)
            .implies(
              any(
                shipDef(step(c, 4)),
                all(step(c, 4).ne(none), not(known(step(c, 4))), place(step(c, 4), 1)),
              ),
            ),
          v
            .eq(7)
            .implies(
              any(wet(step(c, 3)), all(not(known(step(c, 3))), place(step(c, 3), 2))),
            ),
          v
            .eq(8)
            .implies(
              any(
                shipDef(step(c, 3)),
                all(step(c, 3).ne(none), not(known(step(c, 3))), place(step(c, 3), 1)),
              ),
            ),
          v
            .eq(8)
            .implies(
              any(wet(step(c, 4)), all(not(known(step(c, 4))), place(step(c, 4), 2))),
            ),
          v
            .eq(9)
            .implies(
              adj4(c).every((x) => all(call<"num">("value", x).ne(1), place(x, 2))),
            ),
        ),
      }),
    ),
    rule(
      {
        id: "near",
        tier: "Easy",
        says: {
          marks: { outline: setOf(cName) },
          look: say`boats never touch, not even at a corner`,
          move: say`
            ${ring(
              "the ringed square diagonally beside",
              "the ringed squares diagonally beside",
            )} ${outline("this segment")} must be water
          `,
        },
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .let(({ c }) => ({
            D: adj8(c).where((d) => all(d.notIn(adj4(c)), not(known(d)))),
          }))
          .where(({ D }) => D.size.gt(0)),
      },
      ({ D }) => ({ conclude: D.every((d) => place(d, 2)) }),
    ),
    peer.placed({
      as: "touch",
      tier: "Easy",
      group: from({ c: allCells }).where(({ c }) => call<"num">("value", c).eq(1)),
      with: ({ c }) => ({
        peer: from({ p: adj8(c) }).where(({ p }) =>
          all(p.notIn(adj4(c)), not(known(p))),
        ),
        move: place(pName, 2),
      }),
    }),
    count.exact({
      as: "lineShips",
      tier: "Easy",
      group: clueGroup(),
      with: ({ L, v }) => ({
        set: cells(L),
        need: v.minus(ships(cells(L))),
        fill: 1,
        unit: say`this ${name<never>("unit")}`,
        items: say`boat ${plural(name<never>("n"), "square", "squares")}`,
        slots: say`free ${plural(name<never>("n"), "square", "squares")}`,
        fillWord: say`
          must be one${has(name<never>("then"), say`, with ${ring(marked("then"), "its water")}`)}
        `,
      }),
      says: ({ L, v, n }) => ({ terms: { line: L, number: v, placed: n.lt(v) } }),
    }),
    count.exact({
      as: "total",
      tier: "Easy",
      group: from({}).let(() => ({ S: allCells })),
      with: ({ S }) => ({
        fill: 1,
        unit: say`this ${name<never>("unit")}`,
        items: say`boat ${plural(name<never>("n"), "square", "squares")}`,
        slots: say`free ${plural(name<never>("n"), "square", "squares")}`,
        fillWord: say`
          must be one${has(name<never>("then"), say`, with ${ring(marked("then"), "its water")}`)}
        `,
        set: S,
        need: total.minus(ships(S)),
        marks: {},
      }),
      says: () => ({
        look: say`every square of water the puzzle has room for is already marked`,
        again: say`the board`,
        move: say`
          ${ring("every free square (ringed)")} must hold a boat segment${has(
            name<never>("then"),
            say`, with ${ring(marked("then"), "its water")}`,
          )}
        `,
      }),
    }),
    rule(
      {
        id: "center",
        tier: "Easy",
        says: {
          terms: {
            vertical: aName.eq(3),
            center: cName,
            side: first(setOf(aName, bName).where((e) => wet(step(cName, e)))),
            water: step(
              cName,
              first(setOf(aName, bName).where((e) => wet(step(cName, e)))),
            ),
          },
          marks: {
            outline: setOf(
              cName,
              step(cName, first(setOf(aName, bName).where((e) => wet(step(cName, e))))),
            ).where((x) => x.ne(none)),
          },
          move: say`
            its boat must fill ${ring(
              1,
              when(
                name<never>("vertical"),
                "the squares above and below",
                "the squares beside it",
              ),
            )}${has(
              name<never>("then"),
              say`, with ${ring(marked("then"), "its water")}`,
            )}
          `,
          wordings: [
            {
              when: step(
                cName,
                first(setOf(aName, bName).where((e) => wet(step(cName, e)))),
              ).ne(none),
              look: say`
                ${outline(marked("center"), "this middle segment")} has ${outline(
                  marked("water"),
                  say`
                    outlined water ${when(name<never>("vertical"), "beside it", "above or below")}
                  `,
                )}
              `,
            },
            {
              look: say`
                ${outline(marked("center"), "this middle segment")} has the board's
                edge ${when(name<never>("vertical"), "beside it", "above or below")}
              `,
            },
          ],
        },
        for: from({ c: allCells })
          .where(({ c }) => segClue.at(c).eq(6))
          .in(() => ({ a: setOf<"num">(1, 3) }))
          .let(({ a }) => ({ b: a.plus(1) }))
          .let(({ a }) => ({ p: num(4).minus(a) }))
          .let(({ a }) => ({ q: num(5).minus(a) }))
          .where(({ c, a, b }) => any(wet(step(c, a)), wet(step(c, b)))),
      },
      ({ c, p, q }) => ({
        conclude: all(
          not(wet(step(c, p))),
          not(wet(step(c, q))),
          place(step(c, p), 1),
          place(step(c, q), 1),
        ),
      }),
    ),
    rule(
      {
        id: "extend",
        tier: "Easy",
        says: {
          marks: { outline: setOf(cName) },
          look: say`
            every 1-boat is placed and ${outline("this segment")} is shut in on
            three sides
          `,
          move: say`
            its boat must use ${ring(1, "the ringed fourth")}${has(
              name<never>("then"),
              say`, with ${ring(marked("then"), "its water")}`,
            )}
          `,
        },
        for: from({})
          .let(() => ({ F: full(1) }))
          .in(() => ({ c: allCells }))
          .where(({ F, c }) =>
            all(
              F,
              call<"num">("value", c).eq(1),
              not(adj4(c).some((x) => call<"num">("value", x).eq(1))),
            ),
          )
          .let(({ c }) => ({ O: adj4(c).where((x) => not(known(x))) }))
          .where(({ O }) => O.size.eq(1)),
      },
      ({ O }) => ({ conclude: O.every((x) => place(x, 1)) }),
    ),
    count.met({
      as: "lineWater",
      tier: "Easy",
      group: clueGroup(),
      with: ({ L, v }) => ({
        set: cells(L),
        need: v.minus(ships(cells(L))),
        rest: 2,
        zero: v.eq(0),
        unit: say`this ${name<never>("unit")}`,
        has: plural(
          name<never>("number"),
          "its boat square",
          say`all ${name<never>("number")} of its boat squares`,
        ),
        items: say`boat ${plural(name<never>("n"), "square", "squares")}`,
        restWord: "must be water",
      }),
      says: ({ L, v }) => ({ terms: { line: L, number: v } }),
    }),
    rule(
      {
        id: "isolated",
        tier: "Easy",
        says: {
          marks: { outline: adj4(cName) },
          look: say`
            every 1-boat is already placed, and ${outline("water")} or the
            board's edge surrounds ${ring("this square")}
          `,
          move: say`it must be water`,
        },
        for: from({})
          .let(() => ({ F: full(1) }))
          .in(() => ({ c: allCells }))
          .where(({ F, c }) =>
            all(
              F,
              not(known(c)),
              adj4(c).every((x) => call<"num">("value", x).eq(2)),
            ),
          ),
      },
      ({ c }) => ({ conclude: place(c, 2) }),
    ),
    rule(
      {
        id: "grow",
        tier: "Normal",
        says: {
          terms: { length: GName.size },
          marks: { outline: from({ x: GName }).set(({ x }) => x) },
          look: say`every ${name<never>("length")}-boat is already placed`,
          follows: say`
            ${outline("this unfinished boat")} can't stop at ${name<never>("length")}
          `,
          move: say`
            it must continue into ${ring(1, "this square")}${has(
              name<never>("then"),
              say`, with ${ring(marked("then"), "its water")}`,
            )}
          `,
        },
        for: from({ c: allCells })
          .where(({ c }) => call<"num">("value", c).eq(1))
          .in(({ c }) => ({ L: setOf(rowOf(c), col(c)) }))
          .let(({ c, L }) => ({ G: stretch(L, c, shipsOf(L)) }))
          .where(({ c, G }) => all(G.size.ge(2), nth(G, 0).eq(c)))
          .let(({ L, G }) => ({
            E: cells(L).where((x) =>
              all(
                not(known(x)),
                G.some((g) => x.in(adj4(g))),
              ),
            ),
          }))
          .where(({ G, E }) => all(E.size.eq(1), full(G.size))),
      },
      ({ E }) => ({ conclude: E.every((x) => place(x, 1)) }),
    ),
    rule(
      {
        id: "onlyFit",
        tier: "Normal",
        says: {
          terms: { size: mName },
          marks: {
            outline: from({ K: lines })
              .in(({ K }) => ({ d: cells(K) }))
              .where(({ K, d }) => all(starts(K, d), fits(K, run(K, d), mName)))
              .in(({ K, d }) => ({ x: run(K, d) }))
              .set(({ x }) => x),
          },
          look: say`
            only ${outline("the outlined run")} can hold the ${name<never>("size")}-boat
          `,
          move: say`
            ${ring(1, "the ringed square", "every ringed square")} is covered
            wherever it sits${has(
              name<never>("2+then"),
              say`, with ${ring(marked("2+then"), "its water")}`,
            )}
          `,
        },
        for: from({})
          .let(() => ({ M: top }))
          .in(() => ({ L: lines }))
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ L, c }) => starts(L, c))
          .let(({ L, c }) => ({ R: run(L, c) }))
          .let(({ R }) => ({ m: R.size }))
          .where(({ M, L, R, m }) => all(m.eq(M), fits(L, R, m)))
          .let(({ m }) => ({ b: boatsOf(m).minus(done(m)) }))
          .where(({ m, b }) => all(b.eq(1), taking(m).eq(1))),
      },
      ({ L, R, m }) => ({
        conclude: R.every((x) =>
          all(
            place(x, 1),
            any(
              m.gt(1),
              from({ y: adj4(x) })
                .where(({ y }) => y.notIn(cells(L)))
                .every(({ y }) => place(y, 2)),
            ),
          ),
        ),
      }),
    ),
    rule(
      {
        id: "centerRoom",
        tier: "Normal",
        says: {
          terms: { line: LName, number: vName, row: not(vert(LName)) },
          marks: { outline: setOf(cName), stripes: cells(LName), reads: cells(LName) },
          look: say`
            ${stripes()} has no room for a boat running ${when(name<never>("row"), "across", "up and down")}
            through ${outline("this middle segment")}
          `,
          move: say`
            ${ring(
              when(name<never>("row"), "the square to its right", "the square below"),
            )} must be water
          `,
        },
        for: from({ c: allCells })
          .where(({ c }) => segClue.at(c).eq(6))
          .in(({ c }) => ({ L: setOf(rowOf(c), col(c)) }))
          .let(({ L }) => ({ v: nClue.at(L) }))
          .where(({ v }) => v.ge(0))
          .let(({ c, L }) => ({ S: adj4(c).where((x) => x.in(cells(L))) }))
          .where(({ L, v, S }) =>
            all(
              S.size.eq(2),
              v
                .minus(ships(cells(L)))
                .lt(S.count((x) => call<"num">("value", x).ne(1))),
            ),
          ),
      },
      ({ S }) => ({ conclude: S.every((x) => place(x, 2)) }),
    ),
    rule(
      {
        id: "tooLong",
        tier: "Normal",
        says: {
          terms: {
            joined: num(1).plus(
              from({ a: adj4(cName) })
                .where(({ a }) => call<"num">("value", a).eq(1))
                .sum(({ a }) => boat(a).size),
            ),
            largest: MName,
          },
          marks: {
            outline: from({ a: adj4(cName) })
              .where(({ a }) => call<"num">("value", a).eq(1))
              .in(({ a }) => ({ x: boat(a) }))
              .set(({ x }) => x),
          },
          wordings: [
            {
              when: all(
                MName.le(0),
                adj4(cName).some((a) => call<"num">("value", a).eq(1)),
              ),
              look: say`every boat in the fleet has been found`,
              move: say`
                ${ring("this square")}, beside ${outline("the outlined segment", "the outlined segments")},
                must be water
              `,
            },
            {
              when: MName.le(0),
              look: say`every boat in the fleet has been found`,
              move: say`${ring("this square")} must be water`,
            },
            {
              look: say`
                filling ${ring("this square")} joins ${outline("the outlined segment", "the outlined segments")}
                into a boat of ${name<never>("joined")}; the largest still missing is
                ${name<never>("largest")}
              `,
              move: say`it must be water`,
            },
          ],
        },
        for: from({})
          .let(() => ({ M: top }))
          .in(() => ({ c: allCells }))
          .where(({ M, c }) =>
            all(
              not(known(c)),
              num(1)
                .plus(
                  from({ a: adj4(c) })
                    .where(({ a }) => call<"num">("value", a).eq(1))
                    .sum(({ a }) => boat(a).size),
                )
                .gt(M),
            ),
          ),
      },
      ({ c }) => ({ conclude: place(c, 2) }),
    ),
    rule(
      {
        id: "shortRun",
        tier: "Normal",
        says: {
          terms: { length: RName.size },
          marks: { outline: from({ x: RName }).set(({ x }) => x) },
          look: say`
            filling ${outline("this run")} would make a boat of ${name<never>("length")},
            but every ${name<never>("length")}-boat is already placed
          `,
          move: say`${ring("its free square", "its free squares")} must be water`,
        },
        for: from({ L: lines })
          .in(({ L }) => ({ c: cells(L) }))
          .let(({ L, c }) => ({ R: run(L, c) }))
          .where(({ c, R }) => all(R.size.ge(2), nth(R, 0).eq(c)))
          .let(({ R }) => ({ O: open(R) }))
          .where(({ R, O }) => all(O.size.eq(1), full(R.size))),
      },
      ({ O }) => ({ conclude: O.every((x) => place(x, 2)) }),
    ),
    rule(
      {
        id: "hidden",
        tier: "Tricky",
        says: {
          terms: { line: LName, number: vName, left: leftName },
          marks: { stripes: cells(LName), reads: cells(LName) },
          arms: {
            satisfied: {
              when: leftName.eq(0),
              wordings: [
                {
                  when: vName.eq(0),
                  look: say`${stripes()}'s hidden number can only be 0`,
                  move: say`${ring("every square in it")} must be water`,
                },
                {
                  look: say`
                    ${stripes()}'s hidden number can only be ${name<never>("number")},
                    and it has that many boat squares
                  `,
                  move: say`${ring("its other square", "its other squares")} must be water`,
                },
              ],
            },
            forced: {
              when: leftName.eq(OName.size),
              look: say`${stripes()}'s hidden number can only be ${name<never>("number")}`,
              wordings: [
                {
                  when: OName.size.eq(1),
                  follows: say`it needs one more`,
                  move: say`
                    ${ring("its one free square")} must hold a boat segment${has(
                      name<never>("then"),
                      say`, with ${ring(marked("then"), "its water")}`,
                    )}
                  `,
                },
                {
                  follows: say`it needs ${name<never>("left")} more`,
                  move: say`
                    ${ring(say`all ${name<never>("left")} of its free squares`)} must
                    hold boat segments${has(
                      name<never>("then"),
                      say`, with ${ring(marked("then"), "its water")}`,
                    )}
                  `,
                },
              ],
            },
          },
        },
        for: from({ L: lines })
          .where(({ L }) => nClue.at(L).lt(0))
          .let(({ L }) => ({ O: open(cells(L)) }))
          .where(({ O }) => O.size.gt(0))
          .let(({ L }) => ({ v: rec(L) }))
          .where(({ v }) => v.ge(0))
          .let(({ L, v }) => ({ left: v.minus(ships(cells(L))) })),
      },
      ({ O, left }) => ({
        conclude: all(
          left.ge(0),
          left.le(O.size),
          left.eq(0).implies(O.every((c) => place(c, 2))),
          left.eq(O.size).implies(O.every((c) => place(c, 1))),
        ),
      }),
    ),
    rule(
      {
        id: "onlyRuns",
        tier: "Tricky",
        says: {
          terms: { size: mName, runs: rName },
          marks: {
            outline: from({ K: lines })
              .in(({ K }) => ({ d: cells(K) }))
              .where(({ K, d }) => all(starts(K, d), fits(K, run(K, d), mName)))
              .in(({ K, d }) => ({ x: run(K, d) }))
              .set(({ x }) => x),
          },
          wordings: [
            {
              when: rName.eq(1),
              look: say`
                only ${outline("the outlined run")} can hold the ${name<never>("size")}-boat
              `,
              move: say`
                ${ring(1, "the ringed square", "every ringed square")} is covered
                wherever it sits${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
            {
              look: say`
                only ${outline(say`${name<never>("runs")} runs`)} can hold the ${name<never>("runs")}
                remaining ${name<never>("size")}-boats
              `,
              follows: say`every one is used`,
              move: say`
                ${ring(1, "the ringed square", "every ringed square")} is covered
                either way${has(
                  name<never>("2+then"),
                  say`, with ${ring(marked("2+then"), "its water")}`,
                )}
              `,
            },
          ],
        },
        for: from({})
          .let(() => ({ m: top }))
          .where(({ m }) => m.gt(0))
          .in(() => ({ L: lines }))
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ L, c }) => starts(L, c))
          .let(({ L, c }) => ({ R: run(L, c) }))
          .where(({ m, L, R }) =>
            all(ships(R).lt(R.size), fits(L, R, m), R.size.lt(num(2).times(m))),
          )
          .let(({ m, R }) => ({
            C: R.where((x) => all(index(x, R).ge(R.size.minus(m)), index(x, R).lt(m))),
          }))
          .where(({ C }) => C.size.gt(0))
          .let(({ m }) => ({ b: boatsOf(m).minus(done(m)) }))
          .let(({ m }) => ({ r: taking(m) }))
          .where(({ m, b, r }) => all(r.eq(b), not(wide(m)))),
      },
      ({ L, C }) => ({
        conclude: C.every((x) =>
          all(
            place(x, 1),
            any(
              C.size.gt(1),
              from({ y: adj4(x) })
                .where(({ y }) => y.notIn(cells(L)))
                .every(({ y }) => place(y, 2)),
            ),
          ),
        ),
      }),
    ),
    rule(
      {
        id: "shared",
        tier: "Tricky",
        says: {
          long: "Where the middle of the three squares could be the boat, the step rests on a second premise: that boat would fill the line crossing there. Without it the sentence read as unsound to the owner (2026-10-22), since a middle boat need not touch the ringed squares at a corner.",
          terms: {
            line: LName,
            number: vName,
            room: tName,
            middle: all(
              not(known(kName)),
              jName.ge(0),
              jName.minus(ships(cells(KName))).eq(1),
            ),
            deduced: nClue.at(LName).lt(0),
            horizontal: not(vert(LName)),
          },
          wordings: [
            {
              when: all(deducedName, middleName),
              look: say`
                ${stripes()}'s hidden number can only be ${name<never>("number")}. ${stripes(say`This ${name<never>("unit")}`)}
                has ${name<never>("room")} water left
              `,
              follows: say`
                ${outline("an outlined square")} must be a boat, which fills its ${when(name<never>("horizontal"), "column", "row")}
                if central
              `,
              move: say`${ring("the ringed sides")} are water`,
            },
            {
              when: deducedName,
              look: say`
                ${stripes()}'s hidden number can only be ${name<never>("number")}. ${stripes(say`This ${name<never>("unit")}`)}
                has ${name<never>("room")} water left
              `,
              follows: say`${outline("an outlined square")} must be a boat`,
              move: say`${ring("the ringed squares between them")} must be water`,
            },
            {
              when: middleName,
              look: say`${stripes()} has ${name<never>("room")} water left`,
              follows: say`
                ${outline("an outlined square")} must be a boat, which fills its ${when(name<never>("horizontal"), "column", "row")}
                if central
              `,
              move: say`${ring("the ringed sides")} are water`,
            },
            {
              look: say`${stripes()} has ${name<never>("room")} water left`,
              follows: say`${outline("an outlined square")} must be a boat`,
              move: say`${ring("the ringed squares between them")} must be water`,
            },
          ],
          marks: {
            outline: adj4(kName)
              .where((x) => all(x.in(cells(LName)), not(known(x))))
              .plus(
                setOf(kName).where((_x) =>
                  all(
                    not(known(kName)),
                    jName.ge(0),
                    jName.minus(ships(cells(KName))).eq(1),
                  ),
                ),
              ),
            stripes: cells(LName),
            reads: cells(LName),
          },
        },
        for: from({ L: lines })
          .let(({ L }) => ({ v: numDef(L) }))
          .where(({ v }) => v.ge(0))
          .let(({ L, v }) => ({ t: roomDef(L, v) }))
          .where(({ t }) => any(t.eq(1), t.eq(2)))
          .in(({ L }) => ({ k: cells(L) }))
          .let(({ L, k }) => ({ K: crossingDef(L, k) }))
          .let(({ K }) => ({ j: numDef(K) }))
          .let(({ L, k, K, j }) => ({
            s: adj4(k)
              .count((x) => all(x.in(cells(L)), not(known(x))))
              .plus(
                setOf(k).count((x) =>
                  all(not(known(x)), j.ge(0), j.minus(ships(cells(K))).eq(1)),
                ),
              ),
          }))
          .where(({ t, s }) => s.gt(t)),
      },
      ({ L, k }) => ({
        conclude: from({ y: adj4(k) })
          .where(({ y }) => all(y.notIn(cells(L)), not(known(y))))
          .every(({ y }) => place(y, 2)),
      }),
    ),
    rule(
      {
        id: "lastWater",
        tier: "Hard",
        says: {
          terms: {
            horizontal: not(vert(LName)),
            crossing: HName.count((x) => x.notIn(cells(LName))).gt(0),
            ship: falseName,
          },
          look: say`
            if ${ring()} ${when(
              name<never>("ship"),
              say`
                held ${firstFit(
                  say`
                    ${when(
                      name<never>("crossing"),
                      say`
                        its ${when(name<never>("horizontal"), "row's and column's", "column's and row's")} last
                      `,
                      say`its ${when(name<never>("horizontal"), "row's", "column's")} last`,
                    )} boat segment
                  `,
                  say`
                    its ${when(name<never>("horizontal"), "row's", "column's")} last boat
                    segment
                  `,
                  "a boat segment",
                )}
              `,
              say`
                were ${firstFit(
                  say`
                    ${when(
                      name<never>("crossing"),
                      say`
                        its ${when(name<never>("horizontal"), "row's and column's", "column's and row's")} last
                      `,
                      say`its ${when(name<never>("horizontal"), "row's", "column's")} last`,
                    )} water
                  `,
                  say`
                    its ${when(name<never>("horizontal"), "row's", "column's")} last
                    water
                  `,
                  "water",
                )}
              `,
            )}, ${broke}
          `,
          move: say`
            it must hold a boat segment${has(
              name<never>("then"),
              say`, with ${ring(marked("then"), "its water")}`,
            )}
          `,
        },
        for: from({})
          .let(() => ({ T: longest }))
          .in(() => ({ L: lines }))
          .let(({ L }) => ({ v: numDef(L) }))
          .where(({ L, v }) => all(v.ge(0), roomDef(L, v).eq(1)))
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ c }) => not(known(c)))
          .let(({ L, c }) => ({ K: crossingDef(L, c) }))
          .let(({ K }) => ({ j: numDef(K) }))
          .let(({ K, j }) => ({ t: roomDef(K, j) }))
          .let(({ L, c, K, j, t }) => ({
            H: rest(L, c).plus(rest(K, c).where((_x) => all(j.ge(0), t.eq(1)))),
          }))
          .where(({ T, c, H }) => broken(H, setOf(c), T)),
      },
      ({ c }) => ({ conclude: place(c, 1) }),
    ),
    rule(
      {
        id: "lastShip",
        tier: "Hard",
        says: {
          terms: {
            horizontal: not(vert(LName)),
            crossing: WName.count((x) => x.notIn(cells(LName))).gt(0),
            ship: trueName,
          },
          look: say`
            if ${ring()} ${when(
              name<never>("ship"),
              say`
                held ${firstFit(
                  say`
                    ${when(
                      name<never>("crossing"),
                      say`
                        its ${when(name<never>("horizontal"), "row's and column's", "column's and row's")} last
                      `,
                      say`its ${when(name<never>("horizontal"), "row's", "column's")} last`,
                    )} boat segment
                  `,
                  say`
                    its ${when(name<never>("horizontal"), "row's", "column's")} last boat
                    segment
                  `,
                  "a boat segment",
                )}
              `,
              say`
                were ${firstFit(
                  say`
                    ${when(
                      name<never>("crossing"),
                      say`
                        its ${when(name<never>("horizontal"), "row's and column's", "column's and row's")} last
                      `,
                      say`its ${when(name<never>("horizontal"), "row's", "column's")} last`,
                    )} water
                  `,
                  say`
                    its ${when(name<never>("horizontal"), "row's", "column's")} last
                    water
                  `,
                  "water",
                )}
              `,
            )}, ${broke}
          `,
          move: say`it must be water`,
        },
        for: from({})
          .let(() => ({ T: longest }))
          .in(() => ({ L: lines }))
          .let(({ L }) => ({ v: numDef(L) }))
          .where(({ L, v }) => all(v.ge(0), v.minus(ships(cells(L))).eq(1)))
          .in(({ L }) => ({ c: cells(L) }))
          .where(({ c }) => not(known(c)))
          .let(({ L, c }) => ({ K: crossingDef(L, c) }))
          .let(({ K }) => ({ j: numDef(K) }))
          .let(({ K, j }) => ({ u: j.minus(ships(cells(K))) }))
          .let(({ L, c, K, j, u }) => ({
            W: rest(L, c).plus(rest(K, c).where((_x) => all(j.ge(0), u.eq(1)))),
          }))
          .where(({ T, c, W }) => broken(setOf(c), W, T)),
      },
      ({ c }) => ({ conclude: place(c, 2) }),
    ),
    rule(
      {
        id: "centerTrial",
        tier: "Hard",
        says: {
          long: "A trial says what it supposes, the boat through the middle segment one way, then what that would break and the square it decides: the supposition alone is half the line, and each thing it may break names its own mark.",
          terms: { center: cName, vertical: vert(LName) },
          marks: { outline: setOf(cName) },
          look: say`
            if the boat through ${outline(marked("center"), "this middle segment")}
            ran ${when(name<never>("vertical"), "up and down", "across")}, ${broke}
          `,
          move: say`
            ${ring(
              "the ringed square",
              when(
                name<never>("vertical"),
                "the squares above and below it",
                "the squares either side of it",
              ),
            )} must be water
          `,
        },
        for: from({})
          .let(() => ({ T: longest }))
          .in(() => ({ c: allCells }))
          .where(({ c }) => segClue.at(c).eq(6))
          .in(({ c }) => ({ L: setOf(rowOf(c), col(c)) }))
          .let(({ c, L }) => ({ S: adj4(c).where((x) => x.in(cells(L))) }))
          .where(({ T, S }) =>
            all(
              S.size.eq(2),
              S.some((x) => not(known(x))),
              broken(
                S,
                S.where((x) => x.ne(x)),
                T,
              ),
            ),
          ),
      },
      ({ S }) => ({ conclude: S.every((x) => place(x, 2)) }),
    ),
  ],
});
