import {
  abs,
  adj4,
  before,
  edge,
  end1,
  end2,
  known,
  place,
  range,
  through,
} from "../../../../language/builtins.ts";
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
  type Bool,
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
  withPlace,
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 9 });
const h = parameter({ min: 3, max: 9 });
const ruleset = parameter({ min: 0, max: 1 });
const stepDef = define(num(1).minus(ruleset));
const fits = define(
  (p: Cell, q: Cell): Bool => abs(numberClue.at(p).minus(numberClue.at(q))).eq(stepDef),
);
const allEdges = name<SetOf<"edge">>("edges");
const nearest = define((c: Cell) =>
  setOf(c)
    .where((x) => numbered(x))
    .plus(
      from({
        t: through(
          c,
          allEdges.where((e) =>
            all(
              call<"num">("value", e).eq(1),
              not(numbered(end1(e))),
              not(numbered(end2(e))),
            ),
          ),
        ),
      })
        .in(({ t }) => ({ x: adj4(t) }))
        .where(({ t, x }) =>
          all(not(numbered(t)), numbered(x), call<"num">("value", edge(t, x)).eq(1)),
        )
        .set(({ x }) => x),
    ),
);
const numberClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(1, w.times(h)),
  means: from({ y: adj4(its.at) })
    .where(({ y }) => call<"num">("value", edge(its.at, y)).eq(1))
    .in(({ y }) => ({ q: nearest(y) }))
    .where(({ q }) => q.ne(its.at))
    .every(({ q }) => fits(its.at, q)),
});
const wallClue = clue({
  at: "edge",
  value: range(1, 1),
  means: call<"num">("value", its.at).eq(2),
});
const none = name<never>("none");
const numbered = define((c: Cell): Bool => numberClue.at(c).ne(none));
const allCells = name<SetOf<"cell">>("cells");
const takes = define(
  (c: Cell): Term<"num"> =>
    num(2).minus(
      setOf(c).count((k) =>
        all(
          numbered(k),
          any(
            stepDef.eq(0),
            numberClue.at(k).eq(1),
            allCells.count((x) => numberClue.at(x).eq(numberClue.at(k).plus(1))).eq(0),
          ),
        ),
      ),
    ),
);
const lines = define((c: Cell) =>
  adj4(c).count((y) => call<"num">("value", edge(c, y)).eq(1)),
);
const spare = define((c: Cell) => lines(c).lt(takes(c)));
const pieceDef = define((c: Cell) =>
  through(
    c,
    allEdges.where((e) => call<"num">("value", e).eq(1)),
  ),
);
const meets = define((a: Cell, b: Cell) =>
  from({ p: nearest(a) })
    .in(() => ({ q: nearest(b) }))
    .every(({ p, q }) => fits(p, q)),
);
const live = define((a: Cell, b: Cell) =>
  all(
    not(known(edge(a, b))),
    spare(a),
    spare(b),
    meets(a, b),
    any(stepDef.eq(0), b.notIn(pieceDef(a))),
  ),
);
const ways = define((c: Cell) => adj4(c).where((y) => live(c, y)));
const cName = name<never>("c");
const eName = name<never>("e");

export default game({
  game: "chaining",
  produces: "lines",
  sizes: { w, h, ruleset },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: {
    value: {
      sort: "edge",
      domain: range(1, 2).where((d) => any(d.eq(2), wallClue.at(cName).eq(none))),
    },
  },
  define: {
    step: stepDef,
    numbered,
    takes,
    lines,
    spare,
    fits,
    piece: pieceDef,
    nearest,
    meets,
    live,
    ways,
  },
  shape: [
    allCells.every((c) => lines(c).eq(takes(c))),
    from({ c: allCells })
      .where(({ c }) => not(numbered(c)))
      .every(({ c }) => nearest(c).size.eq(2)),
  ],
  rules: {
    numbers: all(
      any(
        stepDef.eq(0),
        allCells.some((x) => numberClue.at(x).eq(2)),
      ),
      from({ x: allCells })
        .where(({ x }) => numbered(x))
        .every(({ x }) =>
          all(
            allCells
              .count((y) => numberClue.at(y).eq(numberClue.at(x)))
              .eq(num(2).minus(stepDef)),
            any(
              numberClue.at(x).eq(1),
              allCells.some((y) => numberClue.at(y).eq(numberClue.at(x).minus(1))),
            ),
          ),
        ),
    ),
  },
  implied: {
    noLoop: from({ e: allEdges })
      .where(({ e }) => call<"num">("value", e).eq(1))
      .every(({ e }) =>
        end2(e).notIn(
          through(
            end1(e),
            allEdges.where((x) => all(call<"num">("value", x).eq(1), x.ne(e))),
          ),
        ),
      ),
  },
  clues: { number: numberClue, wall: wallClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "cross it out", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    lines: { takes: takes(cName) },
    trace: { numbered: { clue: "number", ordered: stepDef.eq(1) } },
    walls: wallClue.at(eName).eq(1),
    plain: ["number"],
    boards: ["4x4"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the square the step reasons from.",
    },
  },
  settings: {
    ruleset: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Path",
          code: "",
          rule: "One line runs through every number in order.",
        },
        { name: "Pairs", code: "p", rule: "A line joins each pair of like numbers." },
      ],
    },
  },
  deal: {
    answer: "paths laid at random, or one path through every square",
    number:
      "each path's two ends, or the ends and as many squares along the path as the tier needs",
    wall: "on the Path ruleset, edges off the path that the board needs",
    tier: "one of the tiers",
    sample: {
      paths: {
        value: 1,
        number: "number",
        single: { on: "Path", walls: { kind: "wall", every: 8 } },
      },
      rest: 2,
    },
  },
  id: [
    { digits: "number", apart: "_" },
    { wallRuns: "wall", after: "," },
  ],
  tiers: ["Easy", "Normal", "Unreasonable"],
  names: {
    forced: "a square with no edge to spare",
    lineBreaks: "a line that would break the board",
  },
  techniques: [
    rule(
      {
        id: "forced",
        tier: "Easy",
        for: from({ c: allCells })
          .let(({ c }) => ({ n: takes(c).minus(lines(c)) }))
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ n, U }) => any(n.lt(0), all(n.gt(0), U.size.le(n)))),
      },
      ({ c, n, U }) => ({
        conclude: all(
          n.ge(0),
          U.size.eq(n),
          from({ i: U })
            .in(({ i }) => ({ j: before(i, U) }))
            .every(({ i, j }) =>
              all(j.notIn(pieceDef(i)), any(numbered(c), meets(i, j))),
            ),
          U.every((y) => place(edge(c, y), 1)),
        ),
        says: {
          terms: { c },
          marks: {},
          look: say`${outline(c, "this square")} has no edge to spare`,
          move: say`${ring("this edge", "these edges")} must take a line`,
        },
      }),
    ),
    rule(
      {
        id: "lineBreaks",
        tier: "Normal",
        for: from({ e: allEdges })
          .let(({ e }) => ({ a: end1(e) }))
          .let(({ e }) => ({ b: end2(e) }))
          .where(({ e, a, b }) =>
            all(
              live(a, b),
              withPlace(
                e,
                1,
                from({ t: pieceDef(a) })
                  .where(({ t }) => spare(t))
                  .some(({ t }) =>
                    not(
                      from({ y: adj4(t) })
                        .where(({ y }) => live(t, y))
                        .some(({ y }) =>
                          any(
                            lines(t).plus(1).eq(takes(t)),
                            before(y, adj4(t)).some((z) => live(t, z)),
                          ),
                        ),
                    ),
                  ),
              ),
            ),
          ),
      },
      ({ e }) => ({
        conclude: place(e, 2),
        says: {
          terms: { e },
          marks: {},
          look: say`
            a line on ${ring("this edge", "these edges")} would leave a square
            short
          `,
          move: say`it must be crossed out`,
        },
      }),
    ),
  ],
});
