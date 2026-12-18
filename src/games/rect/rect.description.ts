import {
  abs,
  at,
  cells,
  edge,
  end1,
  end2,
  height,
  inner,
  known,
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
import {
  derived,
  derivedEach,
  marked,
  oneOf,
  outline,
  type Ref,
  ring,
  say,
  shown,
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
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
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
const meets = define((r: Term<"rect">, s: Term<"rect">) =>
  cells(r).some((x) => x.in(cells(s))),
);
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
const near = define(
  (c: Cell): Term<SetOf<"clue cell">> =>
    clues(numberClue).where((q) =>
      all(
        any(
          v(q).eq(0),
          abs(xOf(c).minus(xOf(at(q))))
            .plus(abs(y(c).minus(y(at(q)))))
            .lt(v(q)),
        ),
        allowed(q).some((r) => c.in(cells(r))),
      ),
    ),
);
const reachers = define((x: Cell) =>
  near(x).where((q) => fits(q).some((r) => x.in(cells(r)))),
);
const core = define((q: Term<"clue cell">) =>
  cells(nth(fits(q), 0)).where((x) => fits(q).every((r) => x.in(cells(r)))),
);
const allCells = name<SetOf<"cell">>("cells");
const sole = define((q: Term<"clue cell">) =>
  allCells.where((x) => all(reachers(x).size.eq(1), q.in(reachers(x)))),
);
const owned = define(
  (q: Term<"clue cell">, r: Term<"rect">): Bool =>
    from({ p: clues(numberClue) })
      .where(({ p }) => p.ne(q))
      .some(({ p }) => core(p).some((x) => x.in(cells(r)))),
);
const starves = define(
  (q: Term<"clue cell">, r: Term<"rect">): Bool =>
    any(
      from({ j: clues(numberClue) })
        .where(({ j }) => j.ne(q))
        .some(({ j }) => fits(j).every((t) => meets(t, r))),
      from({ x: allCells })
        .where(({ x }) => x.notIn(cells(r)))
        .some(({ x }) =>
          not(
            from({ j: reachers(x) })
              .where(({ j }) => j.ne(q))
              .in(({ j }) => ({ t: fits(j) }))
              .where(({ t }) => x.in(cells(t)))
              .some(({ t }) => not(meets(t, r))),
          ),
        ),
    ),
);
const offBoard = define(
  (q: Term<"clue cell">): Bool =>
    all(
      v(q).gt(0),
      from({ a: range(1, v(q)) })
        .where(({ a }) => v(q).mod(a).eq(0))
        .let(({ a }) => ({ b: v(q).over(a) }))
        .where(({ a, b }) =>
          any(
            shapeClue.at(at(q)).eq(none),
            all(shapeClue.at(at(q)).eq(1), a.eq(b)),
            all(shapeClue.at(at(q)).eq(2), b.gt(a)),
            all(shapeClue.at(at(q)).eq(3), a.gt(b)),
          ),
        )
        .some(({ a, b }) =>
          any(
            xOf(at(q)).lt(a.minus(1)),
            xOf(at(q)).plus(a).gt(w),
            y(at(q)).lt(b.minus(1)),
            y(at(q)).plus(b).gt(h),
          ),
        ),
    ),
);
const beyond = define((s: Term<"rect">) =>
  setOf(
    end1(
      nth(
        rim(s).where((e) => call<"num">("value", e).eq(2)),
        0,
      ),
    ),
    end2(
      nth(
        rim(s).where((e) => call<"num">("value", e).eq(2)),
        0,
      ),
    ),
  ).the((x) => x.notIn(cells(s))),
);
const crossing = define((q: Term<"clue cell">, s: Term<"rect">) =>
  any(
    inner(s).some((e) => call<"num">("value", e).eq(1)),
    all(
      rim(s).some((e) => call<"num">("value", e).eq(2)),
      beyond(s).notIn(through(at(q), joined)),
    ),
  ),
);
const leaving = define((q: Term<"clue cell">, s: Term<"rect">) =>
  all(
    not(inner(s).some((e) => call<"num">("value", e).eq(1))),
    rim(s).some((e) => call<"num">("value", e).eq(2)),
    beyond(s).in(through(at(q), joined)),
  ),
);
const blockers = define(
  (q: Term<"clue cell">, r: Term<"rect">): Term<SetOf<"cell">> =>
    from({ s: rects(at(q), v(q)) })
      .where(({ s }) =>
        all(
          s.ne(r),
          shaped(at(q), s),
          from({ x: cells(s) })
            .where(({ x }) => x.ne(at(q)))
            .some(({ x }) => numberClue.at(x).ne(none)),
        ),
      )
      .set(({ s }) =>
        nth(
          cells(s).where((x) => all(x.ne(at(q)), numberClue.at(x).ne(none))),
          0,
        ),
      ),
);
const failing = define((q: Term<"clue cell">, r: Term<"rect">) =>
  from({ i: setOf<"num">(1, 2, 4) })
    .where(({ i }) =>
      any(
        all(i.eq(1), offBoard(q)),
        all(
          i.eq(2),
          from({ s: allowed(q) })
            .where(({ s }) => s.ne(r))
            .some(({ s }) => crossing(q, s)),
        ),
        all(
          i.eq(4),
          from({ s: allowed(q) })
            .where(({ s }) => s.ne(r))
            .some(({ s }) => leaving(q, s)),
        ),
      ),
    )
    .sum(({ i }) => i),
);
const thisRect = (one: Bool) => ring(say`this ${when(one, "square", "rectangle")}`);
const failure = (why: Ref) =>
  oneOf(
    why,
    "run off the board",
    "cross a line",
    "leave out part of the rectangle drawn round it",
  );
const owner = (same: Bool, hidden: Bool) =>
  when(
    same,
    say`other ${name<never>("each")}`,
    when(hidden, say`outlined ${name<never>("each")}`, say`${name<never>("each")}`),
  );
const takes = (
  several: Bool,
  owners: Ref,
  many: Bool,
  alone: Bool,
  same: Bool,
  hidden: Bool,
) => say`
  take ${when(
    several,
    say`
      ${outline(owners, "another outlined clue")}'s ${derived(stripes("striped square"))}
    `,
    say`
      ${when(
        many,
        derived(stripes("the striped squares")),
        derived(stripes("the striped square")),
      )} ${outline(owners, say`the ${owner(same, hidden)}`)} always ${when(alone, "covers", "cover")}
    `,
  )}
`;
const misses = (several: Bool, M: Ref) => say`
  miss ${when(
    several,
    derivedEach(outline(M, "an outlined square")),
    derivedEach(outline(M, "the outlined square", "the outlined squares")),
  )} only it reaches
`;
const cornersName = name<SetOf<"corner">>("corners");
const GName = name<never>("G");

export default game({
  game: "rect",
  catalog: {
    name: "Rectangles",
    aliases: ["Shikaku", "Patches"],
    description: "Rectangles puzzle",
    objective:
      "Divide the grid into rectangles, each holding one clue and the size or shape it asks for.",
    collection: "original",
    family: "regions",
    similar: "Shikaku, Patches",
  },
  help: {
    rules: `Draw lines along the grid edges to divide the grid into rectangles,
so that each rectangle contains exactly one clue and is what that clue
asks for. What a clue can ask depends on the game mode:

{{rulesets}}`,
    controls: `${controls}

The cursor moves by half a square, so it rests on the edges between
squares as well as on the squares themselves.

A drag that starts on a square of a rectangle drawn round one clue
resizes that rectangle. Drag out of it and it grows to take in the square
under the pointer; drag within it and the side nearest where you pressed
follows the pointer in. A side it shares with another such rectangle
stays, and it stops growing where it would run into one. While you drag,
the status line shows the size of the rectangle.

A mark of no line on an edge says the squares either side are in one
rectangle, and drawing a rectangle marks its inside so. A rectangle
closed by lines round one clue, its inside marked so, is that clue's
however you drew it.

Each clue has a color of its own. Its square shows it from the start,
and a rectangle round it fills with it as soon as it is the clue's. Its
sides are in the clue's color while it may still grow, the side two such
rectangles share among them, and become plain lines once it is the size
and shape the clue asks for.`,
    hints: `**Hint** explains the next rectangle rather than simply drawing it, and
says why no other will do. It reads only what is on the board: the
clues and the lines you have drawn, so it carries on from wherever you
are; if one of your lines is wrong, it asks you to fix the highlighted
mistakes first.

${hintMarks}

A clue's **fits** are the rectangles it allows that contain it, stay on
the board, take in no other clue and cross none of your lines. A clue
with a number allows the rectangles of that size; in
{{choice:ruleset:1}}, a clue with a shape allows only that shape, and one
with a question mark allows every size. These are the ideas the hint
teaches, from the plainest up:

* **Only one fit.** When every other rectangle would run off the board,
  take in another clue or cross a line, the one left is the clue's.
* **Only one clue can reach a square.** Every square belongs to some
  rectangle, so when only one clue has a fit covering a square, that
  clue's rectangle covers it, which may leave it one fit.
* **Squares another clue is sure to cover.** When every fit of one
  clue covers the same squares, no other clue can use them.
* **Leaving no room.** A fit that would leave another clue nowhere to
  go, or leave a square that no rectangle could cover, is ruled out.
* **A line no rectangle can cross.** When the only fits across an edge
  are ruled out, for taking a square another clue is sure to cover or
  for missing a square no other clue can reach, the squares beside it
  are in different rectangles, so the edge must be a line. Drawing it
  keeps what you worked out: a fit that crosses a line no longer counts.

An Easy puzzle needs only the first three; a Normal one needs the last
two as well, and the hint uses them only where the first three have
nothing left.

A rectangle you have drawn round a clue tells the hint that those
squares are the clue's: its fits are the ones that contain it, and no
other clue's may use them. Until it has the clue's number of squares it
may still grow, so its sides are not taken as lines, and it is not a
mistake for being too small, only for taking a square the clue's
rectangle does not have. Where the hint finds that one is the whole of
its clue's already, it moves on without a step.

On an Unreasonable board there comes a point where none of these settles
a rectangle or a line. The hint then says that nothing further follows by
deduction instead of choosing for you. Save your position and try one of
the fits of a clue that has only two or three left: if it is wrong, a
few forced rectangles later some clue has no fit left, or a square has
no rectangle that can cover it. The hint carries on from whatever you
draw.`,
    sections: [
      {
        heading: "The clues in {{choice:ruleset:1}}",
        body: `A clue drawn in a frame names its rectangle's shape: a square frame
asks for equal sides, a tall one for a rectangle higher than it is
wide, and a wide one for one wider than it is high. A square of one
cell counts as a square. A clue with no frame allows any shape. A
number is how many squares the rectangle has, and a question mark
says nothing of it.`,
      },
    ],
    origins: `{{choice:ruleset:0}} is Nikoli's *Shikaku*. {{choice:ruleset:1}} is the
puzzle LinkedIn publishes daily under that name.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(numberClue) })
            .let(({ k }) => ({ R: through(at(k), joined) }))
            .where(({ R }) =>
              R.size.eq(clues(numberClue).max((j) => through(at(j), joined).size)),
            ),
        },
        ({ k, R }) => ({
          marks: { outline: { clue: setOf(at(k)) }, stripes: { rectangle: R } },
          says: say`
            ${stripes(marked("rectangle"), "a rectangle")} holds exactly ${outline(marked("clue"), "one clue")}
          `,
        }),
      ),
      rule(
        {
          for: from({ k: clues(numberClue) }).where(({ k }) =>
            all(v(k).gt(0), v(k).eq(clues(numberClue).max((j) => v(j)))),
          ),
        },
        ({ k }) => ({
          marks: {
            outline: { number: setOf(at(k)) },
            stripes: { rectangle: through(at(k), joined) },
          },
          says: say`
            ${outline(marked("number"), "a number")} is how many squares ${stripes(marked("rectangle"), "its rectangle")}
            has
          `,
        }),
      ),
      rule({ for: from({ k: clues(shapeClue) }) }, ({ k }) => ({
        marks: {
          outline: { frame: setOf(at(k)) },
          stripes: { rectangle: through(at(k), joined) },
        },
        says: say`
          ${outline(marked("frame"), "a frame")} names the shape of ${stripes(marked("rectangle"), "its rectangle")}:
          square, tall or wide
        `,
      })),
    ],
  },
  produces: "regions",
  sizes: { w, h, ruleset },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 2) } },
  define: {
    joined,
    meets,
    shaped,
    allowed,
    fits,
    near,
    reachers,
    core,
    sole,
    owned,
    starves,
    offBoard,
    beyond,
    crossing,
    leaving,
    blockers,
    failing,
  },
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
      1: { does: "draw a line", key: "W", paint: "wall" },
      2: { does: "mark no line", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    plain: ["number", "shape"],
    frames: "shape",
    colored: "number",
    closed: GName.count((x) => numberClue.at(x).ne(none)).le(1),
    claims: "number",
    boards: [
      "7x7",
      "7x7p",
      "6x8p",
      "8x10",
      "9x12p",
      "11x11",
      "12x14",
      "15x15",
      "15x19",
      "19x19",
    ],
    boardTiers: {
      "15x19": ["Easy", "Easy"],
      "19x19": ["Easy", "Easy"],
      "6x8p": ["Easy", "Normal"],
      "9x12p": ["Normal", "Normal"],
    },
    boardSkips: {
      "7x7": ["Normal"],
      "8x10": ["Normal"],
      "11x11": ["Normal"],
      "12x14": ["Normal"],
      "15x15": ["Normal"],
    },
    bounds: {
      area: { min: 2, max: 10000 },
      tiers: {
        Unreasonable: {
          shorter: { min: 2 },
          none: ["2x2", "2x3", "2x4", "2x5", "2x6", "2x7", "2x8", "3x3", "3x4"],
        },
      },
    },
    hintMarks: {
      ring: "what the step draws, the rectangle it decides or the one edge it makes a line.",
      outline:
        "what the step reasons from: a clue that blocks another rectangle, a clue that could cross the ringed edge, or a square only one clue can reach.",
      stripes:
        "the squares another clue covers wherever its rectangle goes, which no other rectangle can use.",
    },
  },
  settings: {
    ruleset: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Rectangles",
          code: "",
          rule: "Every clue is a number, and its rectangle has that many squares.",
        },
        {
          name: "Patches",
          code: "p",
          rule: "A clue may name a shape, and has a number of squares or a question mark.",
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
      doc: "How much the board is stretched after it is built. The generator first divides a smaller grid into rectangles and then widens it to full size by stretching rows and columns at random, so a larger factor gives fewer, larger rectangles. 0 means no stretching.",
      min: 0,
      max: 100,
      default: 0,
      omitted: true,
      words: "{percent}% expansion",
    },
  },
  unusedLetters: { a: "size" },
  deal: {
    answer: "the grid divided at random into rectangles, stretched by e",
    number:
      "one in each rectangle, at a random square of it, the board drawn again where the ladder stops short; at Unreasonable, a number moved inside its rectangle while the search finds a second answer",
    shape: "on a Patches board, beside each number, the shape of its rectangle",
    tier: "one of the tiers",
    sample: { walls: { rectangles: true, stretch: "e" } },
    oneIn: { number: through(its.at, joined) },
    beside: { shape: "number" },
    hide: {
      number: { to: 0, first: true, when: "Patches" },
      shape: { when: "Patches" },
    },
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
  tiers: ["Easy", "Normal", "Unreasonable"],
  names: {
    fit: "a clue with only one fit",
    uncovered: "a square no clue can cover",
    boxed: "a clue already walled in",
    reach: "a square only one clue can reach",
    overlap: "squares another clue must cover",
    starve: "a fit that leaves no room",
    line: "a line no rectangle can cross",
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
        says: told(
          {
            Q: setOf(at(q)),
            r: nth(F, 0),
            one: cells(nth(F, 0)).size.eq(1),
            why: failing(q, nth(F, 0)),
            B: blockers(q, nth(F, 0)),
          },
          ({ Q, one, why, B }) => ({
            marks: { outline: blockers(q, nth(F, 0)), reads: cells(nth(F, 0)) },
            move: say`only ${thisRect(one)} fits`,
            wordings: [
              {
                when: v(q).eq(1),
                look: say`A 1 needs no other square`,
                move: say`${ring("this square")} is its whole rectangle`,
              },
              {
                when: why.eq(0),
                look: say`
                  Elsewhere the ${shown(Q)} would take in ${outline("the outlined clue", "the outlined clues")}
                `,
              },
              {
                when: B.size.eq(0),
                look: say`Elsewhere the ${shown(Q)} would ${failure(why)}`,
              },
              {
                when: all(why.gt(2), why.ne(4)),
                look: say`
                  Elsewhere the ${shown(Q)} would take in ${outline("the outlined clue", "the outlined clues")},
                  ${failure(why)}
                `,
              },
              {
                look: say`
                  Elsewhere the ${shown(Q)} would take in ${outline("the outlined clue", "the outlined clues")}
                  or ${failure(why)}
                `,
              },
            ],
          }),
        ),
      }),
    ),
    rule({ id: "uncovered", tier: "Easy", for: from({ c: allCells }) }, ({ c }) => ({
      conclude: reachers(c).size.gt(0),
      says: { terms: { c }, marks: {} },
    })),
    rule(
      {
        id: "boxed",
        tier: "Easy",
        for: from({ q: clues(numberClue) })
          .let(({ q }) => ({ F: fits(q) }))
          .where(({ F }) => F.size.gt(1))
          .in(({ F }) => ({ r: F }))
          .where(({ r }) => rim(r).every((e) => call<"num">("value", e).eq(1))),
      },
      ({ q, r }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: told({ Q: setOf(at(q)), r, one: cells(r).size.eq(1) }, ({ Q, one }) => ({
          marks: { reads: cells(r) },
          look: say`Lines close ${thisRect(one)} round the ${shown(Q)} alone`,
          move: say`it must be the ${shown(Q)}'s whole rectangle`,
        })),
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
      ({ c, Q, q, r }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: told({ Q: setOf(at(q)), r, one: cells(r).size.eq(1) }, ({ one }) => ({
          marks: { outline: setOf(c), reads: cells(r) },
          look: say`No other clue can reach ${derived(outline("the outlined square"))}`,
          follows: say`the ${shown(Q)} must cover it`,
          move: say`${thisRect(one)} is the only way it can`,
        })),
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
      ({ p, K, q, F, r }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: told(
          {
            Q: setOf(at(q)),
            r,
            one: cells(r).size.eq(1),
            same: all(v(p).eq(v(q)), shapeClue.at(at(p)).eq(shapeClue.at(at(q)))),
            several: K.where((x) => F.some((s) => x.in(cells(s)))).size.gt(1),
          },
          ({ Q, one, same, several }) => ({
            marks: {
              outline: setOf(at(p)),
              stripes: K.where((x) => F.some((s) => x.in(cells(s)))),
              reads: cells(r).plus(K.where((x) => F.some((s) => x.in(cells(s))))),
            },
            look: say`
              Wherever ${outline(say`the outlined ${name<never>("each")}`)} goes,
              it covers ${when(
                several,
                derived(stripes("the striped squares")),
                derived(stripes("the striped square")),
              )}
            `,
            follows: say`
              the ${when(same, say`other ${shown(Q)}`, shown(Q))} can't use ${when(several, "them", "it")}
            `,
            move: say`it must take ${thisRect(one)}`,
          }),
        ),
      }),
    ),
    rule(
      {
        id: "starve",
        tier: "Normal",
        for: from({ q: clues(numberClue) })
          .let(({ q }) => ({ F: fits(q) }))
          .where(({ F }) => F.size.gt(1))
          .let(({ q, F }) => ({ G: F.where((r) => not(starves(q, r))) }))
          .where(({ G }) => G.size.eq(1))
          .let(({ G }) => ({ r: nth(G, 0) }))
          .let(({ q, F, r }) => ({
            Z: clues(numberClue).where((j) =>
              all(
                j.ne(q),
                from({ s: F })
                  .where(({ s }) => s.ne(r))
                  .some(({ s }) => fits(j).every((t) => meets(t, s))),
              ),
            ),
          }))
          .let(({ q, F, r }) => ({
            U: allCells.where((x) =>
              from({ s: F })
                .where(({ s }) => all(s.ne(r), x.notIn(cells(s))))
                .some(({ s }) =>
                  not(
                    from({ j: reachers(x) })
                      .where(({ j }) => j.ne(q))
                      .in(({ j }) => ({ t: fits(j) }))
                      .where(({ t }) => x.in(cells(t)))
                      .some(({ t }) => not(meets(t, s))),
                  ),
                ),
            ),
          })),
      },
      ({ q, r, Z, U }) => ({
        conclude: all(
          inner(r).every((e) => place(e, 2)),
          rim(r).every((e) => place(e, 1)),
        ),
        says: told(
          { Q: setOf(at(q)), r, one: cells(r).size.eq(1), S: Z.map((j) => at(j)), U },
          ({ Q, one, S }) => ({
            marks: {
              reads: cells(r)
                .plus(Z.map((j) => at(j)))
                .plus(U),
            },
            move: say`it must take ${thisRect(one)}`,
            wordings: [
              {
                when: U.size.eq(0),
                look: say`
                  Elsewhere the ${shown(Q)} would leave ${derivedEach(
                    outline(S, "the outlined clue", "the outlined clues"),
                  )} no room
                `,
              },
              {
                when: S.size.eq(0),
                look: say`
                  Elsewhere the ${shown(Q)} would leave ${derivedEach(
                    outline(U, "the outlined square", "the outlined squares"),
                  )} no cover
                `,
              },
              {
                look: say`
                  Elsewhere the ${shown(Q)} would leave ${derivedEach(
                    outline(S, "the outlined clue", "the outlined clues"),
                  )} no room or ${derivedEach(
                    outline(U, "the outlined square", "the outlined squares"),
                  )} no cover
                `,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "line",
        tier: "Normal",
        for: from({ e: allEdges })
          .where(({ e }) => not(known(e)))
          .let(({ e }) => ({ a: end1(e) }))
          .let(({ e }) => ({ b: end2(e) }))
          .let(({ a, b }) => ({
            C: reachers(a).where((q) =>
              fits(q).some((r) => all(a.in(cells(r)), b.in(cells(r)))),
            ),
          }))
          .where(({ a, b, C }) =>
            all(
              C.size.gt(0),
              from({ q: C })
                .in(({ q }) => ({ r: fits(q) }))
                .where(({ r }) => all(a.in(cells(r)), b.in(cells(r))))
                .every(({ q, r }) =>
                  any(
                    owned(q, r),
                    sole(q).some((x) => x.notIn(cells(r))),
                  ),
                ),
            ),
          )
          .let(({ a, b, C }) => ({
            O: clues(numberClue).where((p) =>
              from({ q: C })
                .in(({ q }) => ({ r: fits(q) }))
                .where(({ q, r }) => all(a.in(cells(r)), b.in(cells(r)), p.ne(q)))
                .some(({ r }) => core(p).some((x) => x.in(cells(r)))),
            ),
          }))
          .let(({ a, b, C, O }) => ({
            T: from({ q: C })
              .in(({ q }) => ({ r: fits(q) }))
              .where(({ r }) => all(a.in(cells(r)), b.in(cells(r))))
              .in(() => ({ p: O }))
              .where(({ q, p }) => p.ne(q))
              .in(({ p }) => ({ x: core(p) }))
              .where(({ r, x }) => x.in(cells(r)))
              .set(({ x }) => x),
          }))
          .let(({ a, b, C }) => ({
            M: from({ q: C })
              .in(({ q }) => ({ r: fits(q) }))
              .where(({ q, r }) =>
                all(a.in(cells(r)), b.in(cells(r)), not(owned(q, r))),
              )
              .let(({ q, r }) => ({
                m: nth(
                  sole(q).where((x) => x.notIn(cells(r))),
                  0,
                ),
              }))
              .set(({ m }) => m),
          })),
      },
      ({ e, C, O, T, M }) => ({
        conclude: place(e, 1),
        says: told(
          {
            e,
            crossers: C.map((q) => at(q)),
            owners: O.map((p) => at(p)),
            M,
            several: C.size.gt(1),
            alone: O.size.eq(1),
            many: T.size.gt(1),
            same: all(
              C.size.eq(1),
              O.size.eq(1),
              v(nth(O, 0)).eq(v(nth(C, 0))),
              shapeClue.at(at(nth(O, 0))).eq(shapeClue.at(at(nth(C, 0)))),
            ),
            hidden: O.some((p) => v(p).eq(0)),
          },
          ({ crossers, owners, several, alone, many, same, hidden }) => ({
            marks: {
              stripes: T,
              reads: setOf(end1(e), end2(e))
                .plus(C.map((q) => at(q)))
                .plus(O.map((p) => at(p)))
                .plus(T)
                .plus(M),
            },
            move: say`the edge is a line`,
            long: "it names the clues that can cross the edge and the clues whose squares a crossing would take, each by its shape and number, so the player can find them; where both reasons stand, each rules out a different rectangle across the edge, so neither can go",
            wordings: [
              {
                when: M.size.eq(0),
                look: say`
                  Only ${derived(
                    outline(crossers, say`the outlined ${name<never>("each")}`),
                  )} can cross ${ring("this edge")}, and ${when(several, "each", "it")}
                  would ${takes(several, owners, many, alone, same, hidden)}
                `,
              },
              {
                when: T.size.eq(0),
                look: say`
                  Only ${derived(
                    outline(crossers, say`the outlined ${name<never>("each")}`),
                  )} can cross ${ring("this edge")}, and ${when(several, "each", "it")}
                  would ${misses(several, M)}
                `,
              },
              {
                look: say`
                  Only ${derived(
                    outline(crossers, say`the outlined ${name<never>("each")}`),
                  )} can cross ${ring("this edge")}, and ${when(several, "each", "it")}
                  would ${takes(several, owners, many, alone, same, hidden)} or ${misses(several, M)}
                `,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
