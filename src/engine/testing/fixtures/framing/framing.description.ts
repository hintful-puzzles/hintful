import {
  at,
  cells,
  edge,
  end1,
  end2,
  height,
  inner,
  nth,
  place,
  range,
  rects,
  rim,
  through,
  v,
  width,
  x as xOf,
  y,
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
import { outline, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 12 });
const h = parameter({ min: 2, max: 12 });
const ruleset = parameter({ min: 0, max: 1 });
const allEdges = name<SetOf<"edge">>("edges");
const joined = define(allEdges.where((e) => call<"num">("value", e).eq(2)));
const numberClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(0, w.times(h)),
  means: any(
    its.v.eq(0),
    from({})
      .let(() => ({ O: joined }))
      .every(({ O }) => through(its.at, O).size.eq(its.v)),
  ),
  said: { 0: "?" },
});
const shapeClue: ClueKind<"cell"> = clue({
  at: "cell",
  value: range(1, 3),
  means: from({})
    .let(() => ({ O: joined }))
    .let(({ O }) => ({ R: through(its.at, O) }))
    .let(({ R }) => ({ n: R.count((s) => y(s).eq(y(its.at))) }))
    .let(({ R }) => ({ m: R.count((s) => xOf(s).eq(xOf(its.at))) }))
    .every(({ n, m }) =>
      all(
        its.v.eq(1).implies(n.eq(m)),
        its.v.eq(2).implies(m.gt(n)),
        its.v.eq(3).implies(n.gt(m)),
      ),
    ),
  said: { 1: "square", 2: "tall", 3: "wide" },
});
const none = name<never>("none");
const shaped = define(
  (c: Cell, r: Term<"rect">): Bool =>
    any(
      shapeClue.at(c).eq(none),
      all(shapeClue.at(c).eq(1), width(r).eq(height(r))),
      all(shapeClue.at(c).eq(2), height(r).gt(width(r))),
      all(shapeClue.at(c).eq(3), width(r).gt(height(r))),
    ),
);
const allowed = define(
  (q: Term<"clue cell">): Term<SetOf<"rect">> =>
    rects(at(q), v(q)).where((r) =>
      all(
        shaped(at(q), r),
        cells(r)
          .count((x) => numberClue.at(x).ne(none))
          .eq(1),
      ),
    ),
);
const fits = define((q: Term<"clue cell">) =>
  allowed(q).where((r) =>
    all(
      not(inner(r).some((e) => call<"num">("value", e).eq(1))),
      not(rim(r).some((e) => call<"num">("value", e).eq(2))),
    ),
  ),
);
const reachers = define(
  (x: Cell): Term<SetOf<"clue cell">> =>
    clues(numberClue).where((q) => fits(q).some((r) => x.in(cells(r)))),
);
const core = define((q: Term<"clue cell">) =>
  cells(nth(fits(q), 0)).where((x) => fits(q).every((r) => x.in(cells(r)))),
);
const allCells = name<SetOf<"cell">>("cells");
const cornersName = name<SetOf<"corner">>("corners");
const GName = name<never>("G");

export default game({
  game: "framing",
  produces: "regions",
  sizes: { w, h, ruleset },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 2) } },
  define: { joined, shaped, allowed, fits, reachers, core },
  shape: [
    from({})
      .let(() => ({ O: joined }))
      .in(() => ({ e: allEdges }))
      .every(({ O, e }) =>
        call<"num">("value", e)
          .eq(1)
          .iff(end2(e).notIn(through(end1(e), O))),
      ),
    from({ p: cornersName })
      .let(({ p }) => ({ C: cells(p) }))
      .let(({ C }) => ({ a: nth(C, 0) }))
      .let(({ C }) => ({ b: nth(C, 1) }))
      .let(({ C }) => ({ c: nth(C, 2) }))
      .let(({ C }) => ({ d: nth(C, 3) }))
      .every(({ a, b, c, d }) =>
        any(
          call<"num">("value", edge(a, b))
            .eq(1)
            .iff(call<"num">("value", edge(c, d)).eq(1)),
          call<"num">("value", edge(a, c))
            .eq(1)
            .iff(call<"num">("value", edge(b, d)).eq(1)),
        ),
      ),
    from({})
      .let(() => ({ O: joined }))
      .in(() => ({ c: allCells }))
      .every(({ O, c }) =>
        through(c, O)
          .count((x) => numberClue.at(x).ne(none))
          .eq(1),
      ),
  ],
  clues: { number: numberClue, shape: shapeClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "build a wall", key: "W", paint: "wall" },
      2: { does: "mark no wall", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    plain: ["number", "shape"],
    frames: "shape",
    colored: "number",
    closed: GName.count((x) => numberClue.at(x).ne(none)).le(1),
    claims: "number",
    boards: ["7x7", "8x10"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the clue the step reasons from.",
      stripes: "the squares another clue covers wherever it goes.",
    },
  },
  settings: {
    ruleset: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Plain",
          code: "",
          rule: "Each number is how many squares its rectangle has.",
        },
        {
          name: "Framed",
          code: "p",
          rule: "A clue may name its rectangle's shape, and a question mark says nothing of its size.",
          deals: ["shape"],
        },
      ],
    },
    e: {
      kind: "number",
      decimal: true,
      letter: "e",
      kw: "expansion-factor",
      name: "Expansion factor",
      doc: "How much the board is stretched after it is built.",
      min: 0,
      max: 100,
      default: 0,
      omitted: true,
      words: "{percent}% expansion",
    },
  },
  unusedLetters: { a: "size" },
  deal: {
    answer: "the board divided at random into rectangles, stretched by e",
    number:
      "one in each rectangle, at a random square of it, the board drawn again where the ladder stops short; at Unreasonable, a number moved inside its rectangle while the search finds a second answer",
    tier: "one of the tiers",
    sample: { walls: { rectangles: true, stretch: "e" } },
    shape: "on a Framed board, beside each number, the shape of its rectangle",
    oneIn: { number: through(its.at, joined) },
    beside: { shape: "number" },
    hide: { number: { to: 0, first: true, when: "Framed" }, shape: { when: "Framed" } },
  },
  id: [
    {
      digits: "number",
      apart: "_",
      codes: {
        A: "number 0",
        S: "shape 1, number 0",
        T: "shape 2, number 0",
        W: "shape 3, number 0",
      },
    },
  ],
  tiers: ["Easy", "Unreasonable"],
  names: {
    fit: "a clue with only one fit",
    reach: "a square only one clue can reach",
    overlap: "squares another clue must cover",
  },
  techniques: [
    rule(
      {
        id: "fit",
        tier: "Easy",
        for: from({ q: clues(numberClue) }).let(({ q }) => ({ F: fits(q) })),
      },
      ({ q, F }) => ({
        conclude: all(
          F.size.gt(0),
          F.size.eq(1).implies(
            F.every((r) =>
              all(
                inner(r).every((e) => place(e, 2)),
                rim(r).every((e) => place(e, 1)),
              ),
            ),
          ),
        ),
        says: {
          terms: { anchor: setOf(at(q)) },
          marks: { outline: setOf(at(q)) },
          look: say`Only one rectangle fits ${outline(say`the ${name<never>("each")}`)}`,
          move: say`${ring("its edges")} are decided`,
        },
      }),
    ),
    rule(
      {
        id: "reach",
        tier: "Easy",
        for: from({ c: allCells })
          .let(({ c }) => ({ Q: reachers(c) }))
          .where(({ Q }) => Q.size.eq(1))
          .let(({ Q }) => ({ q: nth(Q, 0) }))
          .let(({ c, q }) => ({ F: fits(q).where((r) => c.in(cells(r))) }))
          .where(({ F }) => F.size.eq(1))
          .let(({ F }) => ({ r: nth(F, 0) })),
      },
      ({ c, r }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: {
          terms: { anchor: setOf(c) },
          marks: { outline: setOf(c) },
          look: say`Only one clue can reach ${outline("this square")}`,
          move: say`${ring("its rectangle's edges")} are decided`,
        },
      }),
    ),
    rule(
      {
        id: "overlap",
        tier: "Easy",
        for: from({ p: clues(numberClue) })
          .let(({ p }) => ({ K: core(p) }))
          .where(({ K }) => K.size.gt(1))
          .in(() => ({ q: clues(numberClue) }))
          .where(({ p, q }) => q.ne(p))
          .let(({ q }) => ({ F: fits(q) }))
          .where(({ F }) => F.size.gt(1))
          .let(({ K, F }) => ({
            G: F.where((r) => not(K.some((x) => x.in(cells(r))))),
          }))
          .where(({ F, G }) => all(G.size.eq(1), G.size.lt(F.size)))
          .let(({ G }) => ({ r: nth(G, 0) })),
      },
      ({ K, q, r }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: {
          terms: { anchor: setOf(at(q)) },
          marks: { stripes: K, outline: setOf(at(q)) },
          look: say`${stripes("These squares")} are another clue's wherever it goes`,
          move: say`${ring("the one rectangle left to this clue")} is decided`,
        },
      }),
    ),
  ],
});
