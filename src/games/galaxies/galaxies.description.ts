import {
  adj4,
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
import { one } from "../../language/kinds.ts";
import {
  firstFit,
  marked,
  outline,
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
  name,
  not,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 100 });
const h = parameter({ min: 3, max: 100 });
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
const under = define(
  (x: Cell): Term<SetOf<"clue center">> =>
    clues(dotClue).where((p) => x.in(cells(at(p)))),
);
const none = name<never>("none");
const free = define((x: Cell, q: Term<"clue center">) =>
  all(
    opp(x, at(q)).ne(none),
    under(x).every((p) => p.eq(q)),
    under(opp(x, at(q))).every((p) => p.eq(q)),
  ),
);
const room = define((q: Term<"clue center">) =>
  through(
    nth(cells(at(q)), 0),
    allEdges.where((e) => all(free(end1(e), q), free(end2(e), q))),
  ),
);
const near = define(
  (c: Cell): Term<SetOf<"clue center">> => clues(dotClue).where((q) => c.in(room(q))),
);
const finished = define(
  (x: Cell, O: Term<SetOf<"edge">>): Bool =>
    from({})
      .let(() => ({ R: through(x, O) }))
      .every(({ R }) =>
        clues(dotClue).some((p) =>
          all(
            nth(cells(at(p)), 0).in(R),
            cells(at(p)).every((c) => c.in(R)),
            clues(dotClue).every((r) =>
              any(
                r.eq(p),
                cells(at(r)).every((c) => c.notIn(R)),
              ),
            ),
            R.every((y) => opp(y, at(p)).in(R)),
          ),
        ),
      ),
);
const may = define((x: Cell, q: Term<"clue center">) =>
  all(
    opp(x, at(q)).ne(none),
    any(
      call<"clue center">("arrow", x).eq(none),
      call<"clue center">("arrow", x).eq(q),
    ),
    any(
      call<"clue center">("arrow", opp(x, at(q))).eq(none),
      call<"clue center">("arrow", opp(x, at(q))).eq(q),
    ),
  ),
);
const reach = define((q: Term<"clue center">) =>
  from({})
    .let(() => ({
      T: through(
        nth(cells(at(q)), 0),
        allEdges.where((e) =>
          all(call<"num">("value", e).ne(1), may(end1(e), q), may(end2(e), q)),
        ),
      ),
    }))
    .in(({ T }) => ({ x: T }))
    .where(({ T, x }) => opp(x, at(q)).in(T))
    .set(({ x }) => x),
);
const allCells = name<SetOf<"cell">>("cells");
const cName = name<never>("c");
const vName = name<never>("v");
const GName = name<never>("G");

export default game({
  game: "galaxies",
  catalog: {
    name: "Galaxies",
    aliases: ["Spiral Galaxies", "Tentai Show"],
    description: "Symmetric polyomino puzzle",
    objective: "Divide the grid into rotationally symmetric regions around dots.",
    collection: "original",
    family: "regions",
    similar: "Tentai Show, Spiral",
  },
  help: {
    rules: `Draw lines along grid edges so as to divide the grid up into connected
regions of squares.

Every region should have two-way rotational symmetry, should contain
exactly one dot which is in its center, and should contain no lines
separating two of its own squares from each other. A region satisfying
all of these requirements will be automatically highlighted.`,
    controls: `${controls}

Drag from a dot into a grid square to place an arrow there pointing
back at the dot, to indicate that you think that square must belong
in the same region as that dot. The square opposite the dot gets the
matching arrow at the same time, because a region is symmetric about
its dot. Drag an existing arrow to move it, or drop it off the edge
of the grid to remove it.

You can also drag the other way round: start inside an empty square,
away from its edges, and drag towards a dot, and the arrow is placed when you let go. While
you do, every dot that square could legally belong to is ringed, and
the one you are aiming at is ringed more heavily. If you would rather
work that out for yourself, turn off **While dragging from a square,
ring the dots it could belong to** in Preferences — the gesture keeps
working, without the rings.

Either mouse button will do, and on a touchscreen an ordinary finger
drag works. The keyboard can drag too: on a dot, an arrow or an empty
square, Enter or Space starts the drag, the arrow keys steer it, and
Enter or Space again finishes it.`,
    hints: `**Hint** explains the next step rather than simply making it. Most of
what it says is about the arrows. The square opposite the dot, which the
hint calls its *partner*, gets its arrow at the same time, as always, so
a step about one square rings both. The squares, dots and lines it
reasons from are outlined, so you can see the reason as well as read it.

${hintMarks}

One of the things it looks for is the same thing the drag rings show
you: when only one dot could possibly own a square, because no galaxy
around any other dot can stretch to it, that square is settled, and
dragging from it will ring exactly one dot. Another dot is ruled out
when the square opposite it would be off the board or on top of a dot,
when other dots cut the square off from it, or when either square
already lies in a finished galaxy.

Once two neighboring squares are settled on different dots, the hint
asks for the line between them, and it is those lines, not the arrows,
that finish the puzzle.

Every hint is a deduction you could have made from what is on the board.
On an **Unreasonable** board there may come a point where no deduction is
left and the only way on is to try something and see whether it works —
that is what [the difficulty name means](features#difficulty). The hint
says so rather than guessing for you: save your position, try it, and undo
if it breaks. (Or use **Solve**, if you would rather see the answer.)

A hint is refused while anything on the board contradicts the solution.
The offending squares and lines light up instead, exactly as they do
for **Check & save**.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(dotClue) })
            .let(({ k }) => ({ R: through(nth(cells(at(k)), 0), joined) }))
            .where(({ R }) =>
              R.size.eq(
                clues(dotClue).max((j) => through(nth(cells(at(j)), 0), joined).size),
              ),
            ),
        },
        ({ k, R }) => ({
          marks: { outline: { dot: setOf(at(k)) }, stripes: { region: R } },
          says: say`
            ${stripes(marked("region"), "a region")} looks the same turned half a
            turn about ${outline(marked("dot"), "its dot")}
          `,
        }),
      ),
    ],
  },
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
  define: { joined, under, free, room, near, finished, may, reach },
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
      1: { does: "draw a line", key: "W", paint: "wall" },
      2: { does: "mark no line", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    links: "arrow",
    mirrored: true,
    rings: {
      kw: "galaxies-show-drag-candidates",
      name: "While dragging from a square, ring the dots it could belong to",
    },
    closed: clues(dotClue)
      .where((p) => nth(cells(at(p)), 0).in(GName))
      .size.le(1),
    boards: ["7x7", "10x10", "13x17"],
    bounds: { tiers: { Unreasonable: { none: ["3x3"] } } },
    hintMarks: {
      ring: "the lines and arrows the step decides.",
      outline: "the squares, dot or line the step reasons from.",
      stripes: "the galaxy, or piece of one, the step is about.",
    },
  },
  deal: {
    answer:
      "the grid divided into parts grown each the same turned half a turn about its center, the wiggliest of ten",
    dot: "one at the center of each galaxy, white",
    tier: "one of the tiers",
    sample: { walls: { symmetric: true } },
    never: { dot: [2] },
  },
  id: [{ dots: "dot", cases: [1, 2], closed: false }],
  tierLetters: "nu",
  tiers: ["Easy", "Unreasonable"],
  names: {
    dotTile: "the squares under a dot",
    split: "a wall inside a galaxy",
    separate: "squares in different galaxies",
    enclosed: "a square walled into one galaxy",
    soleOwner: "a square only one dot can own",
    onlyReach: "a square only one galaxy reaches",
    exclave: "a piece's only way to its dot",
    mirrorWall: "a galaxy's mirror symmetry",
  },
  techniques: [
    rule(
      {
        id: "dotTile",
        tier: "Easy",
        for: from({})
          .let(() => ({ O: allEdges.where((e) => call<"num">("value", e).ne(1)) }))
          .in(() => ({ q: clues(dotClue) }))
          .let(({ O, q }) => ({
            T: cells(at(q)).where((c) =>
              all(call<"clue center">("arrow", c).ne(q), not(finished(c, O))),
            ),
          }))
          .where(({ T }) => T.size.gt(0)),
      },
      ({ q, T }) => ({
        conclude: T.every((c) => mark(c, q)),
        says: told({ corner: cells(at(q)).size.eq(4) }, ({ corner }) => ({
          marks: { outline: { center: setOf(at(q)) } },
          look: say`
            ${outline(marked("center"), "the outlined dot")} sits ${when(
              corner,
              "at the corner of four squares",
              "on the side between two squares",
            )}
          `,
          move: say`
            ${when(
              corner,
              ring(
                marked("mark"),
                "the ringed square",
                say`the ${name<never>("live")} ringed squares`,
              ),
              ring(marked("mark"), "the ringed square", "both ringed squares"),
            )} must belong to its galaxy
          `,
        })),
      }),
    ),
    rule(
      {
        id: "split",
        tier: "Easy",
        for: from({ e: allEdges })
          .where(({ e }) => call<"num">("value", e).eq(1))
          .let(({ e }) => ({ q: call<"clue center">("arrow", end1(e)) }))
          .where(({ q }) => q.ne(none)),
      },
      ({ e, q }) => ({ conclude: call<"clue center">("arrow", end2(e)).ne(q) }),
    ),
    rule(
      {
        id: "separate",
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
          marks: {
            outline: { cell: setOf(end1(e), end2(e)), center: setOf(at(p), at(q)) },
          },
          look: say`
            ${outline(marked("cell"), "the outlined squares")} belong to ${outline(marked("center"), "the two outlined dots")},
            one each
          `,
          move: say`${ring("the ringed edge")} must be a line`,
        },
      }),
    ),
    rule(
      {
        id: "enclosed",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => call<"clue center">("arrow", c).eq(none))
          .let(({ c }) => ({
            N: adj4(c).where((n) => call<"num">("value", edge(c, n)).ne(1)),
          }))
          .where(({ N }) => N.size.gt(0))
          .let(({ N }) => ({ q: call<"clue center">("arrow", nth(N, 0)) }))
          .where(({ c, N, q }) =>
            all(
              q.ne(none),
              N.every((n) => call<"clue center">("arrow", n).eq(q)),
              not(clues(dotClue).some((p) => opp(c, at(p)).eq(c))),
              not(
                finished(
                  c,
                  allEdges.where((e) => call<"num">("value", e).ne(1)),
                ),
              ),
            ),
          ),
      },
      ({ c, N, q }) => ({
        conclude: all(mark(c, q), mark(opp(c, at(q)), q)),
        says: {
          marks: {
            outline: N,
            stripes: allCells.where((x) =>
              all(call<"clue center">("arrow", x).eq(q), x.notIn(N)),
            ),
          },
          look: say`
            ${ring(
              marked("mark"),
              "the ringed square",
              "one ringed square",
            )} opens only onto ${outline("the outlined square", "the outlined squares")},
            in ${stripes("the striped galaxy")}
          `,
          move: say`
            ${ring(marked("mark"), "that square", "both ringed squares")} must
            join it
          `,
        },
      }),
    ),
    one.cell({
      as: "soleOwner",
      tier: "Easy",
      group: from({})
        .let(() => ({ O: allEdges.where((e) => call<"num">("value", e).ne(1)) }))
        .in(() => ({ c: allCells })),
      with: ({ O, c, U }) => ({
        square: all(call<"clue center">("arrow", c).eq(none), not(finished(c, O))),
        options: near(c).where((q) => not(finished(opp(c, at(q)), O))),
        move: U.every((q) => all(mark(c, q), mark(opp(c, at(q)), q))),
      }),
      says: ({ U }) => ({
        marks: { outline: { center: setOf(at(nth(U, 0))) } },
        look: say`
          no galaxy but ${outline(marked("center"), "the outlined dot")}'s can
          stretch to ${ring(marked("mark"), "this square", "this pair of squares")}
        `,
        move: say`
          ${ring(
            marked("mark"),
            "the ringed square",
            "both ringed squares",
          )} must belong to that dot
        `,
      }),
    }),
    one.cell({
      as: "onlyReach",
      tier: "Easy",
      group: from({})
        .let(() => ({ O: allEdges.where((e) => call<"num">("value", e).ne(1)) }))
        .in(() => ({ c: allCells })),
      with: ({ O, c, U }) => ({
        square: all(call<"clue center">("arrow", c).eq(none), not(finished(c, O))),
        options: near(c).where((q) => c.in(reach(q))),
        move: U.every((q) => all(mark(c, q), mark(opp(c, at(q)), q))),
      }),
      says: ({ c, U }) => ({
        marks: {
          outline: { center: setOf(at(nth(U, 0))) },
          stripes: reach(nth(U, 0)).where((x) =>
            all(x.ne(c), x.ne(opp(c, at(nth(U, 0))))),
          ),
        },
        look: say`
          only ${outline(marked("center"), "the outlined dot")}'s galaxy can
          still reach ${ring(marked("mark"), "this square", "this pair of squares")}
        `,
        move: say`
          ${ring(
            marked("mark"),
            "the ringed square",
            "both ringed squares",
          )} must join ${stripes("its striped reach")}
        `,
      }),
    }),
    one.cell({
      as: "exclave",
      tier: "Easy",
      group: from({ c: allCells })
        .let(({ c }) => ({ q: call<"clue center">("arrow", c) }))
        .where(({ q }) => q.ne(none))
        .let(({ c, q }) => ({
          G: through(
            c,
            allEdges.where((e) =>
              all(
                call<"num">("value", e).ne(1),
                call<"clue center">("arrow", end1(e)).eq(q),
                call<"clue center">("arrow", end2(e)).eq(q),
              ),
            ),
          ),
        })),
      with: ({ c, q, G, U }) => ({
        square: all(
          nth(G, 0).eq(c),
          nth(cells(at(q)), 0).notIn(G),
          not(
            finished(
              c,
              allEdges.where((e) => call<"num">("value", e).ne(1)),
            ),
          ),
        ),
        options: from({ x: G })
          .in(({ x }) => ({ n: adj4(x) }))
          .where(({ x, n }) =>
            all(
              call<"clue center">("arrow", n).eq(none),
              call<"num">("value", edge(x, n)).ne(1),
            ),
          )
          .set(({ n }) => n),
        move: U.every((l) => all(mark(l, q), mark(opp(l, at(q)), q))),
      }),
      says: ({ q, G }) => ({
        marks: { outline: { center: setOf(at(q)) }, stripes: G },
        look: say`
          ${stripes("the striped square", "the striped squares")} can reach ${outline(marked("center"), "the outlined dot")}
          only through ${ring(marked("mark"), "the ringed square", "one of the ringed squares")}
        `,
        move: say`
          ${ring(marked("mark"), "that square", "it and its partner")} must be
          the dot's too
        `,
      }),
    }),
    rule(
      {
        id: "mirrorWall",
        tier: "Easy",
        for: from({ e: allEdges })
          .where(({ e }) => not(known(e)))
          .in(({ e }) => ({ a: setOf(end1(e), end2(e)) }))
          .let(({ a }) => ({ q: call<"clue center">("arrow", a) }))
          .where(({ q }) => q.ne(none))
          .let(({ e, a }) => ({ b: other(e, a) }))
          .let(({ a, q }) => ({ a2: opp(a, at(q)) }))
          .where(({ a2 }) => a2.ne(none))
          .let(({ q, b }) => ({ b2: opp(b, at(q)) }))
          .where(({ a2, b2 }) =>
            any(b2.eq(none), call<"num">("value", edge(a2, b2)).eq(1)),
          ),
      },
      ({ e, a, q, a2, b2 }) => ({
        conclude: place(e, 1),
        says: told({ rim: b2.eq(none) }, ({ rim }) => ({
          marks: {
            outline: {
              cell: setOf(a, a2),
              center: setOf(at(q)),
              edge: allEdges.where((f) => all(b2.ne(none), f.eq(edge(a2, b2)))),
            },
          },
          wordings: [
            {
              when: a.eq(a2),
              look: say`
                ${outline(marked("cell"), "the outlined square")} mirrors itself
                about ${outline(marked("center"), "the outlined dot")}
              `,
            },
            {
              look: say`
                ${outline(marked("cell"), "the outlined squares")} are partners about
                ${outline(marked("center"), "the outlined dot")}
              `,
            },
          ],
          move: say`
            ${ring("the ringed edge")} must be a line, like ${when(
              rim,
              firstFit("the board's edge opposite", "the border opposite"),
              outline(marked("edge"), "the outlined one"),
            )}
          `,
        })),
      }),
    ),
  ],
});
