import {
  at,
  cells,
  edge,
  end1,
  end2,
  known,
  mark,
  nth,
  opp,
  other,
  place,
  range,
  through,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { marked, outline, ring, say, stripes } from "../../../../language/say.ts";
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
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 9 });
const h = parameter({ min: 3, max: 9 });
const allEdges = name<SetOf<"edge">>("edges");
const joined = define(allEdges.where((e) => call<"num">("value", e).eq(2)));
const dotClue: ClueKind<"center"> = clue({
  at: "center",
  value: range(1, 2),
  means: from({})
    .let(() => ({ O: joined }))
    .let(({ O }) => ({ R: through(nth(cells(its.at), 0), O) }))
    .every(({ R }) =>
      all(
        cells(its.at).every((c) => c.in(R)),
        R.every((c) => opp(c, its.at).in(R)),
      ),
    ),
});
const dotsIn = define(
  (G: Term<SetOf<"cell">>): Term<SetOf<"clue center">> =>
    clues(dotClue).where((p) => nth(cells(at(p)), 0).in(G)),
);
const none = name<never>("none");
const cName = name<never>("c");
const vName = name<never>("v");
const allCells = name<SetOf<"cell">>("cells");
const GName = name<never>("G");

export default game({
  game: "orbiting",
  produces: "regions",
  sizes: { w, h },
  space: { grid: { w, h }, edges: true, centers: true, units: [] },
  answer: {
    value: {
      sort: "edge",
      domain: range(1, 2).where((v) =>
        any(
          v.eq(2),
          not(
            clues(dotClue).some((q) =>
              all(end1(cName).in(cells(at(q))), end2(cName).in(cells(at(q)))),
            ),
          ),
        ),
      ),
    },
  },
  marks: {
    arrow: {
      sort: "cell",
      notation: "one of clues(dot)",
      means: from({})
        .let(() => ({ O: joined }))
        .every(({ O }) => nth(cells(at(vName)), 0).in(through(its.at, O))),
    },
  },
  define: { joined, dotsIn },
  shape: [
    from({})
      .let(() => ({ O: joined }))
      .in(() => ({ e: allEdges }))
      .every(({ O, e }) =>
        call<"num">("value", e)
          .eq(1)
          .iff(end2(e).notIn(through(end1(e), O))),
      ),
    from({})
      .let(() => ({ O: joined }))
      .in(() => ({ c: allCells }))
      .every(({ O, c }) =>
        clues(dotClue)
          .count((p) => nth(cells(at(p)), 0).in(through(c, O)))
          .eq(1),
      ),
  ],
  clues: { dot: dotClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "build a wall", key: "W", paint: "wall" },
      2: { does: "mark no wall", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    links: "arrow",
    mirrored: true,
    rings: {
      kw: "orbiting-rings",
      name: "While dragging from a square, ring the dots it could belong to",
    },
    closed: dotsIn(GName).size.le(1),
    boards: ["5x5"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the dot the step reasons from.",
      stripes: "the region the step is about.",
    },
  },
  deal: {
    answer:
      "the board divided into parts grown each the same turned half a turn about its center, the wiggliest of ten",
    dot: "one at the center of each region, white",
    tier: "one of the tiers",
    sample: { walls: { symmetric: true } },
    never: { dot: [2] },
  },
  id: [{ dots: "dot", cases: [1, 2], closed: false }],
  tiers: ["Easy", "Unreasonable"],
  names: {
    mirror: "a region's half-turn symmetry",
    apart: "squares round different dots",
    inside: "a region already joined",
    touching: "the squares round a dot",
    pointed: "squares pointing at different dots",
  },
  techniques: [
    rule(
      {
        id: "touching",
        tier: "Easy",
        for: from({ q: clues(dotClue) })
          .let(({ q }) => ({
            T: cells(at(q)).where((c) =>
              all(opp(c, at(q)).ne(c), call<"clue center">("arrow", c).ne(q)),
            ),
          }))
          .where(({ T }) => T.size.gt(0)),
      },
      ({ q, T }) => ({
        conclude: T.every((c) => mark(c, q)),
        says: {
          terms: { anchor: T },
          marks: { outline: { center: setOf(at(q)) } },
          look: say`
            ${outline(marked("center"), "the outlined dot")} touches ${ring(marked("mark"), "these squares")}
          `,
          move: say`each must point at it`,
        },
      }),
    ),
    rule(
      {
        id: "pointed",
        tier: "Easy",
        for: from({ e: allEdges })
          .where(({ e }) => not(known(e)))
          .let(({ e }) => ({ p: call<"clue center">("arrow", end1(e)) }))
          .where(({ p }) => p.ne(none))
          .let(({ e }) => ({ q: call<"clue center">("arrow", end2(e)) }))
          .where(({ p, q }) => all(q.ne(none), q.ne(p))),
      },
      ({ e, p, q }) => ({
        conclude: place(e, 1),
        says: {
          terms: { anchor: setOf(end1(e), end2(e)) },
          marks: { outline: { center: setOf(at(p), at(q)) } },
          look: say`
            ${ring("this edge")} runs between squares pointing at ${outline(marked("center"), "two different dots")}
          `,
          move: say`it must be a wall`,
        },
      }),
    ),
    rule(
      {
        id: "mirror",
        tier: "Easy",
        for: from({})
          .let(() => ({ O: joined }))
          .in(() => ({ e: allEdges }))
          .where(({ e }) => not(known(e)))
          .in(({ e }) => ({ a: setOf(end1(e), end2(e)) }))
          .let(({ O, a }) => ({ R: through(a, O) }))
          .let(({ R }) => ({ Q: dotsIn(R) }))
          .where(({ Q }) => Q.size.eq(1))
          .let(({ Q }) => ({ q: nth(Q, 0) }))
          .let(({ e, a }) => ({ b: other(e, a) }))
          .let(({ a, q }) => ({ a2: opp(a, at(q)) }))
          .where(({ a2 }) => a2.ne(none))
          .let(({ q, b }) => ({ b2: opp(b, at(q)) }))
          .where(({ a2, b2 }) => any(b2.eq(none), known(edge(a2, b2)))),
      },
      ({ e, R, q, a2, b2 }) => ({
        conclude: all(
          b2.eq(none).implies(place(e, 1)),
          b2.ne(none).implies(place(e, call<"num">("value", edge(a2, b2)))),
        ),
        says: {
          terms: { anchor: R },
          marks: { outline: { center: setOf(at(q)) }, stripes: R },
          look: say`
            ${stripes("this region")} turns about ${outline(marked("center"), "the outlined dot")}
          `,
          move: say`${ring("this edge")} must match its mirror`,
        },
      }),
    ),
    rule(
      {
        id: "apart",
        tier: "Easy",
        for: from({})
          .let(() => ({ O: joined }))
          .in(() => ({ e: allEdges }))
          .where(({ e }) => not(known(e)))
          .let(({ O, e }) => ({ P: dotsIn(through(end1(e), O)) }))
          .where(({ P }) => P.size.eq(1))
          .let(({ O, e }) => ({ Q: dotsIn(through(end2(e), O)) }))
          .where(({ P, Q }) => all(Q.size.eq(1), nth(P, 0).ne(nth(Q, 0)))),
      },
      ({ e, P, Q }) => ({
        conclude: place(e, 1),
        says: {
          terms: { anchor: setOf(end1(e), end2(e)) },
          marks: { outline: { center: setOf(at(nth(P, 0)), at(nth(Q, 0))) } },
          look: say`
            ${ring("this edge")} runs between ${outline(marked("center"), "two dots'")}
            regions
          `,
          move: say`it must be a wall`,
        },
      }),
    ),
    rule(
      {
        id: "inside",
        tier: "Easy",
        for: from({})
          .let(() => ({ O: joined }))
          .in(() => ({ e: allEdges }))
          .where(({ O, e }) =>
            all(call<"num">("value", e).ne(2), end2(e).in(through(end1(e), O))),
          ),
      },
      ({ O, e }) => ({
        conclude: place(e, 2),
        says: {
          terms: { anchor: through(end1(e), O) },
          marks: { stripes: through(end1(e), O), reads: through(end1(e), O) },
          look: say`
            ${stripes("this region")} already holds the squares either side of ${ring("this edge")}
          `,
          move: say`it can't be a wall`,
        },
      }),
    ),
  ],
});
