import {
  angles,
  apex,
  before,
  edges,
  end1,
  ends,
  first,
  index,
  known,
  nth,
  place,
  range,
  relate,
  related,
  strike,
  through,
} from "../../../../language/builtins.ts";
import {
  clue as clueOf,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { count, loop } from "../../../../language/kinds.ts";
import {
  marked,
  outline,
  plural,
  ring,
  say,
  type Words,
  when,
} from "../../../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  filling,
  from as fromOf,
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

const w = parameter({ min: 3, max: 9 });
const hSize = parameter({ min: 3, max: 9 });
const type = parameter({ min: 0, max: 2 });
const numberClue = clueOf({
  at: "face",
  value: range(0, 30),
  means: edges(its.at)
    .count((e) => call<"num">("value", e).eq(1))
    .eq(its.v),
});
const dotLines = define((c: Cell) =>
  edges(c).count((e) => call<"num">("value", e).eq(1)),
);
const dotOpen = define((c: Cell) => edges(c).count((e) => not(known(e))));
const faceLines = define((f: Term<"face">) =>
  edges(f).count((e) => call<"num">("value", e).eq(1)),
);
const faceOpen = define((f: Term<"face">) => edges(f).count((e) => not(known(e))));
const need = define((f: Term<"face">) => numberClue.at(f).minus(faceLines(f)));
const open = define((S: Term<SetOf<"edge">>) => S.where((e) => not(known(e))));
const bare = define((a: Term<"angle">) => edges(a).every((e) => not(known(e))));
const trueName = name<"bool">("true");
const holds = define((f: Term<"face">, S: Term<SetOf<"edge">>, k: Num) =>
  filling({ g: S }, "cand")
    .where(({ g }) =>
      all(
        S.sum((x) => g.of(x)).eq(num(2).times(S.size).minus(k)),
        fromOf({ x: S })
          .in(({ x }) => ({ y: before(x, S) }))
          .every(({ x, y }) =>
            fromOf({ a: angles(f) })
              .where(({ a }) => all(x.in(edges(a)), y.in(edges(a))))
              .every(({ a }) =>
                num(4)
                  .minus(g.of(x))
                  .minus(g.of(y))
                  .in(call<SetOf<"num">>("corner", a)),
              ),
          ),
      ),
    )
    .some(() => trueName),
);
const allFaces = name<SetOf<"face">>("faces");
const none = name<never>("none");
const clueGroup = () =>
  fromOf({ f: allFaces }).where(({ f }) => numberClue.at(f).ne(none));
const allCells = name<SetOf<"cell">>("cells");
const outlineFace = name<SetOf<never>>("outlineFace");
const allEdges = name<SetOf<"edge">>("edges");
const allAngles = name<SetOf<"angle">>("angles");
const outlineAngle = name<SetOf<never>>("outlineAngle");

export default game({
  game: "tessellating",
  produces: "lines",
  sizes: { w, h: hSize, type },
  space: { tiling: { by: "type" }, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 2) } },
  define: { dotLines, dotOpen, faceLines, faceOpen, need, open, bare, holds },
  shape: [allCells.every((c) => any(dotLines(c).eq(0), dotLines(c).eq(2)))],
  rules: {
    loop: all(
      allEdges.some((e) => call<"num">("value", e).eq(1)),
      fromOf({})
        .let(() => ({ L: allEdges.where((e) => call<"num">("value", e).eq(1)) }))
        .in(() => ({ a: allCells }))
        .where(({ a }) => dotLines(a).gt(0))
        .in(() => ({ b: allCells }))
        .where(({ b }) => dotLines(b).gt(0))
        .every(({ L, a, b }) => b.in(through(a, L))),
    ),
  },
  implied: {
    meets: fromOf({ c: allCells })
      .in(({ c }) => ({ e: edges(c) }))
      .where(({ e }) => call<"num">("value", e).eq(1))
      .every(({ c }) => dotLines(c).eq(2)),
  },
  marks: {
    corner: {
      sort: "angle",
      notation: "set of range(0, 2)",
      of: edges(its.at).count((e) => call<"num">("value", e).eq(1)),
    },
    pair: { sort: "edge", notation: "alike or opposite" },
  },
  clues: { number: numberClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "cross it out", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    lines: { takes: num(2), one: true },
    noted: ["corner", "pair"],
    reasoning: {
      bound: "clueBound",
      settles: ["cornerOther", "cornerBoth"],
      exit: "cornerExit",
      matching: "matchingPair",
      faceParity: "parityClue",
      dotParity: "parityDot",
      related: "related",
      cornerCount: "cornerFromClue",
      cornerAtDot: "cornerAtDot",
      cornerAcross: "cornerAcross",
      cornerOpposite: "cornerOppositeExit",
      cornerFromPair: "cornerFromPair",
      pairAtFace: "pairAtClue",
      pairAtDot: "pairAtDot",
      pairFromCorner: "pairFromCorner",
      linkFace: "linkClue",
      linkDot: "linkDot",
      ahead: ["clueFull", "clueStarved", "clueBlockedPair", "clueOneShort"],
    },
    ruledOut: { kw: "draw-faint-lines", name: "Draw excluded grid lines faintly" },
    autoFollow: {
      kw: "auto-follow",
      name: "Auto-follow unique paths of edges",
      choices: ["No", "Based on grid only", "Based on grid and game state"],
    },
    autoRuleOut: {
      kw: "auto-rule-out",
      name: "Rule out edges that counting has already settled",
      counts: "number",
    },
    boards: ["4x4"],
    more: [{ board: "5x5t1", tier: "Normal" }],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the face or dot the step reasons from.",
    },
  },
  settings: {
    type: {
      kind: "choice",
      gives: "size",
      letter: "t",
      kw: "grid-type",
      name: "Grid type",
      doc: "The tiling the loop is drawn on.",
      choices: [
        {
          name: "Squares",
          tiling: "square",
          turns: true,
          bounds: { shorter: { min: 3 } },
        },
        {
          name: "Honeycomb",
          tiling: "honeycomb",
          bounds: { shorter: { min: 3 }, width: { min: 4 } },
        },
        {
          name: "Penrose (rhombs)",
          tiling: "penrose_p3_thick",
          turns: true,
          bounds: { shorter: { min: 3 } },
        },
      ],
    },
  },
  deal: {
    answer: "a loop grown over the faces at random",
    number:
      "each face's lines in the answer, then removed in a random order while the ladder still finishes the board",
    tier: "the lowest tier whose ladder finishes the board",
    sample: { loop: { value: 1 }, rest: 2 },
    hide: { number: {} },
    unreached: [{ tiers: ["Normal"], when: all(type.eq(2), w.eq(3), hSize.eq(3)) }],
  },
  id: [{ digits: "number", alphabet: true }],
  tiers: ["Easy", "Normal", "Tricky", "Hard"],
  names: {
    deadEnd: "a line that would dead-end",
    lineContinues: "a line with one way to go on",
    dotFull: "a dot with its two lines",
    clueFull: "a clue with all its lines",
    clueStarved: "a clue needing every open edge",
    clueBlockedPair: "an edge joining two dots with lines",
    clueOneShort: "the one edge a clue can spare",
    earlyLoop: "a loop closing too early",
    closed: "the loop already closed",
    related: "an edge paired with a settled one",
    cornerAtDot: "a corner at a dot with a line",
    cornerOther: "a corner's other edge",
    cornerBoth: "a dot's last two open edges",
    clueBound: "a clue counted with its corners",
    cornerFromClue: "a corner read from a clue",
    cornerAcross: "corners across a dot",
    cornerExit: "the loop's way out of a dot",
    cornerOppositeExit: "the opposite corner at a dot",
    matchingPair: "a matching pair at a clue",
    pairAtClue: "a pair read from a clue",
    parityClue: "a clue's third edge from a pair",
    linkClue: "pairs linked around a clue",
    pairFromCorner: "a pair read from a corner",
    cornerFromPair: "a corner read from a pair",
    pairAtDot: "a pair read from a dot",
    parityDot: "a dot's third edge from a pair",
    linkDot: "pairs linked at a dot",
  },
  techniques: [
    rule(
      {
        id: "deadEnd",
        tier: "Easy",
        for: fromOf({ c: allCells }).where(({ c }) =>
          all(dotLines(c).eq(0), dotOpen(c).eq(1)),
        ),
      },
      ({ c }) => ({
        conclude: fromOf({ e: edges(c) })
          .where(({ e }) => not(known(e)))
          .every(({ e }) => place(e, 2)),
        says: {
          terms: { c },
          marks: { outline: { cell: setOf(c) } },
          look: say`
            ${outline(marked("cell"), "The outlined dot")} has no line and no
            other open edge
          `,
          follows: say`a line on ${ring()} would dead-end`,
          move: say`it can't be a line`,
        },
      }),
    ),
    rule(
      {
        id: "lineContinues",
        tier: "Easy",
        for: fromOf({ c: allCells })
          .let(({ c }) => ({ o: dotOpen(c) }))
          .where(({ c, o }) => all(dotLines(c).eq(1), o.le(1))),
      },
      ({ c, o }) => ({
        conclude: all(
          o.eq(1),
          fromOf({ e: edges(c) })
            .where(({ e }) => not(known(e)))
            .every(({ e }) => place(e, 1)),
        ),
        says: {
          terms: { c },
          marks: { outline: { cell: setOf(c) } },
          look: say`
            The line at ${outline(marked("cell"), "the outlined dot")} has no
            other way to go on
          `,
          move: say`${ring()} must be a line`,
        },
      }),
    ),
    count.met({
      as: "dotFull",
      tier: "Easy",
      group: fromOf({ c: allCells }),
      with: ({ c }) => ({
        rest: 2,
        items: plural(name<never>("n"), "line", "lines"),
        restWord: "can't be a line",
        set: edges(c),
        need: num(2).minus(dotLines(c)),
        unit: "the outlined dot",
        mark: (words: Words) => outline(marked("cell"), words),
        marks: { outline: { cell: setOf(c) } },
        has: "its two lines",
      }),
      says: ({ c }) => ({ terms: { c } }),
    }),
    count.met({
      as: "clueFull",
      tier: "Easy",
      group: clueGroup(),
      with: ({ f }) => ({
        set: edges(f),
        need: need(f),
        rest: 2,
        zero: numberClue.at(f).eq(0),
        unit: say`this ${name<never>("clue")}`,
        mark: (words: Words) => outline(marked("face"), words),
        marks: { outline: { face: setOf(f) } },
        has: plural(
          name<never>("clue"),
          "its line",
          say`all ${name<never>("clue")} of its lines`,
        ),
        items: plural(name<never>("n"), "line", "lines"),
        restWord: "can't be a line",
      }),
      says: ({ f }) => ({ terms: { f, clue: numberClue.at(f) } }),
    }),
    count.exact({
      as: "clueStarved",
      tier: "Easy",
      group: clueGroup(),
      with: ({ f }) => ({
        set: edges(f),
        need: need(f),
        fill: 1,
        unit: say`this ${name<never>("clue")}`,
        mark: (words: Words) => outline(marked("face"), words),
        marks: { outline: { face: setOf(f) } },
        items: plural(name<never>("n"), "line", "lines"),
        slots: say`open ${plural(name<never>("n"), "edge", "edges")}`,
        fillWord: "must be a line",
      }),
      says: ({ f, n }) => ({
        terms: { f, clue: numberClue.at(f), placed: n.lt(numberClue.at(f)) },
      }),
    }),
    rule(
      {
        id: "clueBlockedPair",
        tier: "Easy",
        for: fromOf({ f: allFaces })
          .where(({ f }) =>
            all(
              numberClue.at(f).ne(none),
              need(f).eq(faceOpen(f).minus(1)),
              faceOpen(f).gt(2),
            ),
          )
          .in(({ f }) => ({ e: edges(f) }))
          .where(({ f, e }) =>
            all(
              not(known(e)),
              ends(e).every((c) =>
                all(
                  dotLines(c).gt(0),
                  fromOf({ g: edges(f) })
                    .where(({ g }) => all(g.ne(e), c.in(ends(g))))
                    .every(({ g }) => not(known(g))),
                ),
              ),
            ),
          ),
      },
      ({ f, e }) => ({
        conclude: all(
          place(e, 2),
          fromOf({ g: edges(f) })
            .where(({ g }) => all(g.ne(e), not(known(g))))
            .every(({ g }) => place(g, 1)),
        ),
        says: told(
          {
            f,
            n: numberClue.at(f),
            between: e,
            rest: edges(f).where((g) => all(g.ne(e), not(known(g)))),
          },
          ({ n, between, rest }) => ({
            long: 'It says both halves of the conclusion, because settling the whole face is the point (the owner, 2026-09-19), and the rest of the face is named "the other edges", as a bare "the rest" names nothing.',
            marks: { outline: { face: setOf(f), cell: ends(e) } },
            look: say`${outline(marked("cell"), "Both outlined dots")} have a line`,
            follows: say`joining them leaves ${outline(marked("face"), say`this ${n}`)} short`,
            move: say`
              ${ring(between, "that edge")} can't be one and ${ring(rest, "the other edges")}
              must be lines
            `,
          }),
        ),
      }),
    ),
    rule(
      {
        id: "clueOneShort",
        tier: "Easy",
        for: fromOf({ f: allFaces })
          .where(({ f }) =>
            all(
              numberClue.at(f).ne(none),
              need(f).eq(faceOpen(f).minus(1)),
              faceOpen(f).gt(2),
            ),
          )
          .in(({ f }) => ({ a: angles(f) }))
          .where(({ a }) => all(bare(a), dotLines(apex(a)).gt(0))),
      },
      ({ f, a }) => ({
        conclude: fromOf({ g: edges(f) })
          .where(({ g }) => all(not(known(g)), g.notIn(edges(a))))
          .every(({ g }) => place(g, 1)),
        says: told({ f, n: numberClue.at(f) }, ({ n }) => ({
          marks: { outline: { face: setOf(f), cell: setOf(apex(a)) } },
          look: say`
            ${outline(marked("face"), say`this ${n}`)} can spare one edge and
            must spare it at ${outline(marked("cell"), "the outlined dot")},
            which has a line
          `,
          move: say`${ring("the ringed edge", "each ringed edge")} must be a line`,
        })),
      }),
    ),
    loop.early({
      as: "earlyLoop",
      tier: "Easy",
      with: ({ L, e, G }) => ({
        elsewhere: any(
          L.some((g) => end1(g).notIn(G)),
          fromOf({ f: allFaces })
            .where(({ f }) => numberClue.at(f).ne(none))
            .some(({ f }) => need(f).ne(edges(f).count((x) => x.eq(e)))),
        ),
        marks: {
          outline: {
            edge: L.where((g) => end1(g).in(G)),
            face: allFaces.where((f) =>
              all(
                not(L.some((g) => end1(g).notIn(G))),
                numberClue.at(f).ne(none),
                need(f).ne(edges(f).count((x) => x.eq(e))),
              ),
            ),
          },
        },
        line: (words: Words) => outline(marked("edge"), words),
        off: outlineFace.size.gt(0),
        offWords: say`
          leaves ${outline(marked("face"), "the outlined clue", "the outlined clues")} unmet
        `,
      }),
    }),
    loop.closed({ as: "closed", tier: "Easy", with: { lines: dotLines } }),
    rule(
      {
        id: "related",
        tier: "Easy",
        for: fromOf({ e: allEdges })
          .where(({ e }) => not(known(e)))
          .in(({ e }) => ({ g: related(e) }))
          .where(({ g }) => known(g)),
      },
      ({ e, g }) => ({
        conclude: all(
          call<SetOf<"num">>("pair", e, g)
            .eq(setOf<"num">(1))
            .implies(place(e, call<"num">("value", g))),
          call<SetOf<"num">>("pair", e, g)
            .eq(setOf<"num">(2))
            .implies(place(e, num(3).minus(call<"num">("value", g)))),
        ),
        says: { terms: { e, from: g }, marks: { outline: { edge: setOf(g) } } },
      }),
    ),
    rule(
      {
        id: "cornerAtDot",
        tier: "Normal",
        for: fromOf({ c: allCells })
          .where(({ c }) => dotLines(c).eq(1))
          .in(({ c }) => ({ a: angles(c) }))
          .where(({ a }) => bare(a)),
      },
      ({ c, a }) => ({
        conclude: all(strike(a, 2), dotOpen(c).eq(2).implies(strike(a, 0))),
        says: { terms: { c, a }, marks: { outline: { cell: setOf(c) } } },
      }),
    ),
    rule(
      {
        id: "cornerOther",
        tier: "Normal",
        for: fromOf({ a: allAngles })
          .where(({ a }) => call<SetOf<"num">>("corner", a).ne(setOf<"num">(0, 1, 2)))
          .in(({ a }) => ({ e: edges(a) }))
          .in(({ a }) => ({ g: edges(a) }))
          .where(({ a, e, g }) =>
            all(
              g.ne(e),
              known(e),
              not(known(g)),
              any(
                all(
                  call<"num">("value", e).eq(1),
                  num(2).notIn(call<SetOf<"num">>("corner", a)),
                ),
                all(
                  call<"num">("value", e).eq(2),
                  num(0).notIn(call<SetOf<"num">>("corner", a)),
                ),
              ),
            ),
          ),
      },
      ({ a, e, g }) => ({
        conclude: place(g, num(3).minus(call<"num">("value", e))),
        says: { terms: { a, c: apex(a) }, marks: { outline: { angle: setOf(a) } } },
      }),
    ),
    rule(
      {
        id: "cornerBoth",
        tier: "Normal",
        for: fromOf({ a: allAngles })
          .where(({ a }) =>
            all(call<SetOf<"num">>("corner", a).ne(setOf<"num">(0, 1, 2)), bare(a)),
          )
          .let(({ a }) => ({ c: apex(a) }))
          .where(({ c }) => all(dotLines(c).eq(0), dotOpen(c).eq(2))),
      },
      ({ a, c }) => ({
        conclude: all(
          any(
            num(0).in(call<SetOf<"num">>("corner", a)),
            num(2).in(call<SetOf<"num">>("corner", a)),
          ),
          num(2)
            .notIn(call<SetOf<"num">>("corner", a))
            .implies(edges(a).every((e) => place(e, 2))),
          num(0)
            .notIn(call<SetOf<"num">>("corner", a))
            .implies(edges(a).every((e) => place(e, 1))),
        ),
        says: {
          terms: { a, c },
          marks: { outline: { angle: setOf(a), cell: setOf(c) } },
        },
      }),
    ),
    rule(
      {
        id: "clueBound",
        tier: "Normal",
        for: fromOf({ f: allFaces })
          .where(({ f }) =>
            all(
              numberClue.at(f).ne(none),
              angles(f).some((a) =>
                all(bare(a), call<SetOf<"num">>("corner", a).ne(setOf<"num">(0, 1, 2))),
              ),
            ),
          )
          .let(({ f }) => ({ n: numberClue.at(f) }))
          .in(({ f }) => ({ e: edges(f) }))
          .where(({ e }) => not(known(e)))
          .let(({ f, e }) => ({ S: edges(f).minus(setOf(e)) }))
          .let(({ f, n, S }) => ({ P: holds(f, S, n) }))
          .let(({ f, n, S }) => ({ Q: holds(f, S, n.minus(1)) }))
          .where(({ P, Q }) => any(not(P), not(Q))),
      },
      ({ f, n, e, P, Q }) => ({
        conclude: all(
          any(P, Q),
          not(P).implies(place(e, 1)),
          not(Q).implies(place(e, 2)),
        ),
        says: { terms: { f, n }, marks: { outline: { face: setOf(f) } } },
      }),
    ),
    rule(
      {
        id: "cornerFromClue",
        tier: "Tricky",
        for: fromOf({ f: allFaces })
          .where(({ f }) => numberClue.at(f).ne(none))
          .let(({ f }) => ({ n: numberClue.at(f) }))
          .let(({ f }) => ({ k: need(f) }))
          .let(({ f }) => ({ o: faceOpen(f) }))
          .where(({ f, k, o }) =>
            any(
              k.le(1),
              k.ge(o.minus(1)),
              angles(f).some((b) =>
                call<SetOf<"num">>("corner", b).ne(setOf<"num">(0, 1, 2)),
              ),
            ),
          )
          .in(({ f }) => ({ a: angles(f) }))
          .where(({ a }) => bare(a))
          .let(({ f, a }) => ({ S: edges(f).minus(edges(a)) }))
          .let(({ f, n, S }) => ({ P: holds(f, S, n.minus(2)) }))
          .let(({ f, n, S }) => ({ Q: holds(f, S, n) }))
          .where(({ a, P, Q }) =>
            any(
              all(not(P), num(2).in(call<SetOf<"num">>("corner", a))),
              all(not(Q), num(0).in(call<SetOf<"num">>("corner", a))),
            ),
          ),
      },
      ({ f, n, a, P, Q }) => ({
        conclude: all(not(P).implies(strike(a, 2)), not(Q).implies(strike(a, 0))),
        says: { terms: { f, n, a }, marks: { outline: { face: setOf(f) } } },
      }),
    ),
    rule(
      {
        id: "cornerAcross",
        tier: "Tricky",
        for: fromOf({ a: allAngles })
          .where(({ a }) => all(num(0).notIn(call<SetOf<"num">>("corner", a)), bare(a)))
          .in(({ a }) => ({ b: angles(apex(a)) }))
          .where(({ a, b }) =>
            all(
              num(2).in(call<SetOf<"num">>("corner", b)),
              edges(b).every((e) => e.notIn(edges(a))),
            ),
          ),
      },
      ({ a, b }) => ({
        conclude: strike(b, 2),
        says: {
          terms: { a, b },
          marks: { outline: { angle: setOf(a), cell: setOf(apex(a)) } },
        },
      }),
    ),
    rule(
      {
        id: "cornerExit",
        tier: "Tricky",
        for: fromOf({ a: allAngles })
          .where(({ a }) =>
            all(call<SetOf<"num">>("corner", a).eq(setOf<"num">(1)), bare(a)),
          )
          .let(({ a }) => ({ c: apex(a) }))
          .where(({ c }) => all(dotLines(c).eq(0), dotOpen(c).eq(3))),
      },
      ({ a, c }) => ({
        conclude: fromOf({ e: edges(c) })
          .where(({ e }) => all(not(known(e)), e.notIn(edges(a))))
          .every(({ e }) => place(e, 1)),
        says: {
          terms: { a, c },
          marks: { outline: { angle: setOf(a), cell: setOf(c) } },
        },
      }),
    ),
    rule(
      {
        id: "cornerOppositeExit",
        tier: "Tricky",
        for: fromOf({ a: allAngles })
          .where(({ a }) =>
            all(call<SetOf<"num">>("corner", a).eq(setOf<"num">(1)), bare(a)),
          )
          .let(({ a }) => ({ c: apex(a) }))
          .where(({ c }) => all(dotLines(c).eq(0), dotOpen(c).eq(4)))
          .in(({ c }) => ({ b: angles(c) }))
          .where(({ a, b }) =>
            all(
              bare(b),
              call<SetOf<"num">>("corner", b).ne(setOf<"num">(1)),
              edges(b).every((e) => e.notIn(edges(a))),
            ),
          ),
      },
      ({ a, c, b }) => ({
        conclude: all(strike(b, 0), strike(b, 2)),
        says: {
          terms: { a, b, c },
          marks: { outline: { angle: setOf(a), cell: setOf(c) } },
        },
      }),
    ),
    rule(
      {
        id: "matchingPair",
        tier: "Hard",
        for: fromOf({ f: allFaces })
          .where(({ f }) => numberClue.at(f).ne(none))
          .let(({ f }) => ({ n: need(f) }))
          .let(({ f }) => ({ o: faceOpen(f) }))
          .where(({ n, o }) => any(n.eq(1), o.minus(n).eq(1)))
          .in(({ f }) => ({ e: edges(f) }))
          .where(({ e }) => not(known(e)))
          .in(({ f }) => ({ g: edges(f) }))
          .where(({ f, e, g }) =>
            all(
              not(known(g)),
              index(g, edges(f)).gt(index(e, edges(f))),
              call<SetOf<"num">>("pair", e, g).eq(setOf<"num">(1)),
            ),
          ),
      },
      ({ f, n, e, g }) => ({
        conclude: all(
          n.eq(1).implies(all(place(e, 2), place(g, 2))),
          n.ne(1).implies(all(place(e, 1), place(g, 1))),
        ),
        says: {
          terms: { f, n: numberClue.at(f), e, g },
          marks: { outline: { face: setOf(f) } },
        },
      }),
    ),
    rule(
      {
        id: "pairAtClue",
        tier: "Hard",
        for: fromOf({ f: allFaces })
          .where(({ f }) => all(numberClue.at(f).ne(none), need(f).ge(0)))
          .let(({ f }) => ({ O: edges(f).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(2))
          .let(({ O }) => ({ e: nth(O, 0) }))
          .let(({ O }) => ({ g: nth(O, 1) }))
          .where(({ e, g }) => call<SetOf<"num">>("pair", e, g).eq(setOf<"num">(1, 2))),
      },
      ({ f, e, g }) => ({
        conclude: relate(e, g, num(1).plus(need(f).mod(2))),
        says: {
          terms: { f, n: numberClue.at(f), e, g },
          marks: { outline: { face: setOf(f) } },
        },
      }),
    ),
    rule(
      {
        id: "parityClue",
        tier: "Hard",
        for: fromOf({ f: allFaces })
          .where(({ f }) => all(numberClue.at(f).ne(none), need(f).ge(0)))
          .let(({ f }) => ({ O: edges(f).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(3))
          .in(({ O }) => ({ e: O }))
          .in(({ O }) => ({ g: O }))
          .where(({ O, e, g }) =>
            all(
              index(g, O).gt(index(e, O)),
              call<SetOf<"num">>("pair", e, g).size.eq(1),
            ),
          )
          .let(({ O, e, g }) => ({ k: first(O.minus(setOf(e, g))) })),
      },
      ({ f, e, g, k }) => ({
        conclude: place(
          k,
          num(2).minus(
            need(f)
              .plus(first(call<SetOf<"num">>("pair", e, g)))
              .minus(1)
              .mod(2),
          ),
        ),
        says: {
          terms: { f, n: numberClue.at(f), e, g },
          marks: { outline: { face: setOf(f) } },
        },
      }),
    ),
    rule(
      {
        id: "linkClue",
        tier: "Hard",
        for: fromOf({ f: allFaces })
          .where(({ f }) => all(numberClue.at(f).ne(none), need(f).ge(0)))
          .let(({ f }) => ({ O: edges(f).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(4))
          .in(({ O }) => ({ e: O }))
          .in(({ O }) => ({ g: O }))
          .where(({ O, e, g }) =>
            all(
              index(g, O).gt(index(e, O)),
              call<SetOf<"num">>("pair", e, g).size.eq(1),
            ),
          )
          .let(({ O, e, g }) => ({ R: O.minus(setOf(e, g)) }))
          .let(({ R }) => ({ h: nth(R, 0) }))
          .let(({ R }) => ({ k: nth(R, 1) }))
          .where(({ h, k }) => call<SetOf<"num">>("pair", h, k).eq(setOf<"num">(1, 2))),
      },
      ({ f, e, g, h, k }) => ({
        conclude: relate(
          h,
          k,
          num(1).plus(
            need(f)
              .plus(first(call<SetOf<"num">>("pair", e, g)))
              .minus(1)
              .mod(2),
          ),
        ),
        says: {
          terms: { f, n: numberClue.at(f), e, g },
          marks: { outline: { face: setOf(f) } },
        },
      }),
    ),
    rule(
      {
        id: "pairFromCorner",
        tier: "Hard",
        for: fromOf({ a: allAngles })
          .where(({ a }) =>
            all(call<SetOf<"num">>("corner", a).eq(setOf<"num">(1)), bare(a)),
          )
          .let(({ a }) => ({ e: nth(edges(a), 0) }))
          .let(({ a }) => ({ g: nth(edges(a), 1) }))
          .where(({ e, g }) => call<SetOf<"num">>("pair", e, g).eq(setOf<"num">(1, 2))),
      },
      ({ a, e, g }) => ({
        conclude: relate(e, g, 2),
        says: { terms: { a }, marks: { outline: { angle: setOf(a) } } },
      }),
    ),
    rule(
      {
        id: "cornerFromPair",
        tier: "Hard",
        for: fromOf({ a: allAngles })
          .where(({ a }) =>
            all(call<SetOf<"num">>("corner", a).ne(setOf<"num">(1)), bare(a)),
          )
          .let(({ a }) => ({ e: nth(edges(a), 0) }))
          .let(({ a }) => ({ g: nth(edges(a), 1) }))
          .where(({ e, g }) => call<SetOf<"num">>("pair", e, g).eq(setOf<"num">(2))),
      },
      ({ a, e, g }) => ({
        conclude: all(strike(a, 0), strike(a, 2)),
        says: { terms: { a, e, g } },
      }),
    ),
    rule(
      {
        id: "pairAtDot",
        tier: "Hard",
        for: fromOf({ c: allCells })
          .let(({ c }) => ({ O: edges(c).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(2))
          .let(({ O }) => ({ e: nth(O, 0) }))
          .let(({ O }) => ({ g: nth(O, 1) }))
          .where(({ e, g }) => call<SetOf<"num">>("pair", e, g).eq(setOf<"num">(1, 2))),
      },
      ({ c, e, g }) => ({
        conclude: relate(e, g, num(1).plus(dotLines(c).mod(2))),
        says: { terms: { c, e, g }, marks: { outline: { cell: setOf(c) } } },
      }),
    ),
    rule(
      {
        id: "parityDot",
        tier: "Hard",
        for: fromOf({ c: allCells })
          .let(({ c }) => ({ O: edges(c).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(3))
          .in(({ O }) => ({ e: O }))
          .in(({ O }) => ({ g: O }))
          .where(({ O, e, g }) =>
            all(
              index(g, O).gt(index(e, O)),
              call<SetOf<"num">>("pair", e, g).size.eq(1),
            ),
          )
          .let(({ O, e, g }) => ({ k: first(O.minus(setOf(e, g))) })),
      },
      ({ c, e, g, k }) => ({
        conclude: place(
          k,
          num(2).minus(
            dotLines(c)
              .plus(first(call<SetOf<"num">>("pair", e, g)))
              .minus(1)
              .mod(2),
          ),
        ),
        says: { terms: { c, e, g }, marks: { outline: { cell: setOf(c) } } },
      }),
    ),
    rule(
      {
        id: "linkDot",
        tier: "Hard",
        for: fromOf({ c: allCells })
          .let(({ c }) => ({ O: edges(c).where((e) => not(known(e))) }))
          .where(({ O }) => O.size.eq(4))
          .in(({ O }) => ({ e: O }))
          .in(({ O }) => ({ g: O }))
          .where(({ O, e, g }) =>
            all(
              index(g, O).gt(index(e, O)),
              call<SetOf<"num">>("pair", e, g).size.eq(1),
            ),
          )
          .let(({ O, e, g }) => ({ R: O.minus(setOf(e, g)) }))
          .let(({ R }) => ({ h: nth(R, 0) }))
          .let(({ R }) => ({ k: nth(R, 1) }))
          .where(({ h, k }) => call<SetOf<"num">>("pair", h, k).eq(setOf<"num">(1, 2))),
      },
      ({ c, e, g, h, k }) => ({
        conclude: relate(
          h,
          k,
          num(1).plus(
            dotLines(c)
              .plus(first(call<SetOf<"num">>("pair", e, g)))
              .minus(1)
              .mod(2),
          ),
        ),
        says: { terms: { c, e, g }, marks: { outline: { cell: setOf(c) } } },
      }),
    ),
  ],
  steps: {
    boundLine: told({ n: "number", fewer: "number" }, ({ n, fewer }) => ({
      ring: "edge",
      marks: { outline: ["face", "angle"] },
      move: say`${ring()} must be a line`,
      wordings: [
        {
          when: outlineAngle.size.eq(0),
          look: say`
            ${outline(marked("face"), say`this ${n}'s`)} other edges can give it
            only ${fewer}
          `,
        },
        {
          look: say`
            ${outline(marked("face"), say`this ${n}'s`)} other edges can give it
            only ${fewer}, counting ${outline(
              marked("angle"),
              "the marked corner",
              "each marked corner",
            )} as one
          `,
        },
      ],
    })),
    boundEmpty: told({ n: "number", single: "flag" }, ({ n, single }) => ({
      ring: "edge",
      marks: { outline: ["face", "angle"] },
      move: say`${ring()} can't be a line`,
      wordings: [
        {
          when: outlineAngle.size.eq(0),
          look: say`
            ${outline(marked("face"), say`this ${n}`)} already has ${when(single, "its line", say`all ${n}`)}
          `,
        },
        {
          look: say`
            ${outline(marked("face"), say`this ${n}`)} already has ${when(single, "its line", say`all ${n}`)},
            counting ${outline(marked("angle"), "the marked corner", "each marked corner")} as one
          `,
        },
      ],
    })),
    cornerOtherLine: {
      ring: "edge",
      marks: { outline: ["angle"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} needs a line; one
        edge there is ruled out
      `,
      move: say`${ring("the ringed edge")} must be a line`,
    },
    cornerBothLines: {
      ring: "edge",
      marks: { outline: ["angle", "cell"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} needs a line; ${outline(marked("cell"), "the outlined dot")}
        takes both or neither
      `,
      move: say`${ring("both ringed edges")} must be lines`,
    },
    cornerOtherEmpty: {
      ring: "edge",
      marks: { outline: ["angle"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} can take one line at
        most; one edge there is already a line
      `,
      move: say`${ring()} can't be one`,
    },
    cornerNeither: {
      ring: "edge",
      marks: { outline: ["angle", "cell"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} can take one line at
        most; ${outline(marked("cell"), "the outlined dot")} takes both or
        neither
      `,
      move: say`${ring("neither ringed edge")} can be one`,
    },
    cornerExit: {
      ring: "edge",
      marks: { outline: ["angle", "cell"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} takes exactly one
        line; ${outline(marked("cell"), "the outlined dot")} has no line yet
      `,
      move: say`${ring()} must be its second`,
    },
    matchingPair: told({ n: "number", line: "flag" }, ({ n, line }) => ({
      ring: "edge",
      marks: { outline: ["face", "pair"] },
      look: say`
        ${outline(marked("pair"), "The marked pair")} makes ${ring("these two edges")}
        match, and ${outline(marked("face"), say`this ${n}`)} ${when(
          line,
          "can spare one more edge",
          "has room for one more line",
        )}
      `,
      move: when(line, "both must be lines", "neither can be one"),
    })),
    parityFace: told(
      { n: "number", needed: "number", opposite: "flag", line: "flag" },
      ({ n, needed, opposite, line }) => ({
        ring: "edge",
        marks: { outline: ["face", "pair"] },
        look: say`
          ${outline(marked("face"), say`this ${n}`)} needs ${needed} more; ${outline(marked("pair"), "the marked pair")}
          makes two of its open edges give ${when(opposite, "exactly 1", "0 or 2")}
        `,
        move: say`${ring()} ${when(line, "must be a line", "can't be a line")}`,
      }),
    ),
    parityDot: told(
      { hasLine: "flag", opposite: "flag", line: "flag" },
      ({ hasLine, opposite, line }) => ({
        ring: "edge",
        marks: { outline: ["cell", "pair"] },
        look: say`
          ${outline(marked("cell"), "The outlined dot")} has ${when(hasLine, "one line", "no line")};
          ${outline(marked("pair"), "the marked pair")} makes two of its open
          edges give ${when(opposite, "exactly 1", "0 or 2")}
        `,
        move: say`${ring()} ${when(line, "must be a line", "can't be a line")}`,
      }),
    ),
    related: told(
      { opposite: "flag", fromLine: "flag", line: "flag" },
      ({ opposite, fromLine, line }) => ({
        ring: "edge",
        marks: { outline: ["pair", "edge"] },
        look: say`
          ${outline(marked("pair"), "The marked pair")} makes ${ring()} ${when(opposite, "the opposite of", "match")}
          ${outline(marked("edge"), say`the marked ${when(fromLine, "line", "ruled-out edge")}`)}
        `,
        move: say`it ${when(line, "must be a line", "can't be a line")}`,
      }),
    ),
    cornerAtDot: told({ atMost: "flag", exactly: "flag" }, ({ atMost, exactly }) => ({
      ring: "angle",
      marks: { outline: ["cell"] },
      wordings: [
        {
          when: atMost,
          look: say`${outline(marked("cell"), "The outlined dot")} already has a line`,
          move: say`${ring()} can take one line at most`,
        },
        {
          look: say`
            The line at ${outline(marked("cell"), "the outlined dot")} can only
            go on through ${ring()}
          `,
          move: say`it ${when(exactly, "must take exactly one line", "needs a line")}`,
        },
      ],
    })),
    cornerFromClue: told(
      { n: "number", total: "number", atLeast: "flag" },
      ({ n, total, atLeast }) => ({
        ring: "angle",
        marks: { outline: ["face", "angle"] },
        wordings: [
          {
            when: all(atLeast, total.eq(0), outlineAngle.size.eq(0)),
            look: say`
              ${outline(marked("face"), say`this ${n}'s`)} other edges are ruled
              out
            `,
            move: say`${ring()} needs a line`,
          },
          {
            when: all(atLeast, outlineAngle.size.eq(0)),
            look: say`
              ${outline(marked("face"), say`this ${n}'s`)} other edges can give it ${total}
              at most
            `,
            move: say`${ring()} needs a line`,
          },
          {
            when: atLeast,
            look: say`
              ${outline(marked("face"), say`this ${n}'s`)} other edges can give it ${total}
              at most, counting ${outline(
                marked("angle"),
                "the marked corner",
                "each marked corner",
              )} as one
            `,
            move: say`${ring()} needs a line`,
          },
          {
            when: all(n.eq(1), outlineAngle.size.eq(0)),
            look: say`${outline(marked("face"), say`this ${n}`)} takes one line`,
            move: say`${ring()} can take one at most`,
          },
          {
            when: outlineAngle.size.eq(0),
            look: say`
              ${outline(marked("face"), say`this ${n}'s`)} other edges already give
              it ${total}
            `,
            move: say`${ring()} can take one line at most`,
          },
          {
            look: say`
              ${outline(marked("face"), say`this ${n}'s`)} other edges already give
              it ${total}, counting ${outline(
                marked("angle"),
                "the marked corner",
                "each marked corner",
              )} as one
            `,
            move: say`${ring()} can take one line at most`,
          },
        ],
      }),
    ),
    cornerAcross: {
      ring: "angle",
      marks: { outline: ["angle", "cell"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} across ${outline(marked("cell"), "the outlined dot")}
        needs a line
      `,
      move: say`${ring()} can take one line at most`,
    },
    cornerOppositeExit: {
      ring: "angle",
      marks: { outline: ["angle", "cell"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} takes exactly one of
        ${outline(marked("cell"), "the outlined dot's")} two lines
      `,
      move: say`${ring()} needs the other`,
    },
    cornerFromPair: told(
      { exactly: "flag", atMost: "flag" },
      ({ exactly, atMost }) => ({
        ring: "angle",
        marks: { outline: ["pair"] },
        look: say`
          ${outline(marked("pair"), "The marked pair")} makes ${ring("this corner's")}
          edges opposites
        `,
        move: say`
          it ${when(
            exactly,
            "must take exactly one line",
            when(atMost, "can take one line at most", "needs a line"),
          )}
        `,
      }),
    ),
    pairAtClue: told(
      { n: "number", needed: "number", opposite: "flag" },
      ({ n, needed, opposite }) => ({
        ring: "pair",
        marks: { outline: ["face"] },
        look: say`
          Only ${ring("these two edges")} of ${outline(marked("face"), say`this ${n}`)}
          are still open, and it needs ${needed} more
        `,
        move: say`they ${when(opposite, "must be opposites", "must match")}`,
      }),
    ),
    pairAtDot: told({ hasLine: "flag", opposite: "flag" }, ({ hasLine, opposite }) => ({
      ring: "pair",
      marks: { outline: ["cell"] },
      look: say`
        Only ${ring("these two edges")} at ${outline(marked("cell"), "the outlined dot")}
        are still open, and it has ${when(hasLine, "one line", "no line")}
      `,
      move: say`they ${when(opposite, "must be opposites", "must match")}`,
    })),
    pairAtCorner: {
      ring: "pair",
      marks: { outline: ["angle"] },
      look: say`
        ${outline(marked("angle"), "The marked corner")} takes exactly one
        line
      `,
      move: say`${ring("these two edges")} must be opposites`,
    },
    pairAcrossClue: told(
      { n: "number", needed: "number", pairOpposite: "flag", opposite: "flag" },
      ({ n, needed, pairOpposite, opposite }) => ({
        ring: "pair",
        marks: { outline: ["face", "pair"] },
        look: say`
          ${outline(marked("face"), say`this ${n}`)} needs ${needed} more from
          four open edges, and ${outline(marked("pair"), "the marked pair")}
          gives ${when(pairOpposite, "exactly 1", "0 or 2")}
        `,
        move: say`
          ${ring("these two edges")} ${when(opposite, "must be opposites", "must match")}
        `,
      }),
    ),
    pairAcrossDot: told(
      { hasLine: "flag", pairOpposite: "flag", opposite: "flag" },
      ({ hasLine, pairOpposite, opposite }) => ({
        ring: "pair",
        marks: { outline: ["cell", "pair"] },
        look: say`
          ${outline(marked("cell"), "The outlined dot")} has ${when(hasLine, "one line", "no line")}
          and four open edges; ${outline(marked("pair"), "the marked pair")}
          gives ${when(pairOpposite, "exactly 1", "0 or 2")}
        `,
        move: say`
          ${ring("these two edges")} ${when(opposite, "must be opposites", "must match")}
        `,
      }),
    ),
    pairChain: told({ mixed: "flag", opposite: "flag" }, ({ mixed, opposite }) => ({
      ring: "pair",
      marks: { outline: ["edge", "pair"] },
      wordings: [
        {
          when: mixed,
          look: say`
            One of ${ring("these edges")} matches ${outline(marked("edge"), "the marked edge")}
            ${outline(marked("pair"), "the marked pairs")} share and the other
            its opposite
          `,
          move: say`they must be opposites`,
        },
        {
          when: opposite,
          look: say`
            ${ring("These two edges")} are each the opposite of ${outline(marked("edge"), "the marked edge")}
            ${outline(marked("pair"), "the marked pairs")} share
          `,
          move: say`they must match`,
        },
        {
          look: say`
            ${ring("These two edges")} each match ${outline(marked("edge"), "the marked edge")}
            ${outline(marked("pair"), "the marked pairs")} share
          `,
          move: say`they must match`,
        },
      ],
    })),
  },
});
