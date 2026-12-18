import {
  abs,
  adj4,
  before,
  edge,
  end1,
  end2,
  first,
  index,
  known,
  nth,
  place,
  range,
  through,
} from "../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  broke,
  firstFit,
  marked,
  oneOf,
  outline,
  ring,
  say,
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
  num as numOf,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
  withPlace,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 133 });
const h = parameter({ min: 3, max: 133 });
const ruleset = parameter({ min: 0, max: 1 });
const stepDef = define(numOf(1).minus(ruleset));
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
    numOf(2).minus(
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
const stuck = define((t: Cell) =>
  all(
    spare(t),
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
);
const shortNear = define((a: Cell, b: Cell, d: Cell) =>
  from({ t: pieceDef(a) })
    .where(({ t }) => any(t.eq(a), t.eq(b), t.eq(d), spare(t)))
    .some(({ t }) =>
      any(
        stuck(t),
        adj4(t).some((s) => stuck(s)),
      ),
    ),
);
const deadDef = define((t: Cell) =>
  any(
    lines(t).gt(0),
    adj4(t).some((y) => live(t, y)),
  ),
);
const leavesDead = define((a: Cell, b: Cell, d: Cell) =>
  from({ t: pieceDef(a) })
    .where(({ t }) => any(t.eq(a), t.eq(b), t.eq(d), spare(t)))
    .some(({ t }) =>
      any(
        all(stuck(t), deadDef(t)),
        adj4(t).some((s) => all(stuck(s), deadDef(s))),
      ),
    ),
);
const cutsOff = define((a: Cell, b: Cell, d: Cell) =>
  from({ t: pieceDef(a) })
    .where(({ t }) => any(t.eq(a), t.eq(b), t.eq(d), spare(t)))
    .some(({ t }) =>
      any(
        all(stuck(t), not(deadDef(t))),
        adj4(t).some((s) => all(stuck(s), not(deadDef(s)))),
      ),
    ),
);
const ruled = define(
  (i: Cell, j: Cell, P: Term<SetOf<"cell">>, X: Term<SetOf<"cell">>) =>
    any(
      all(P.size.gt(0), not(P.every((y) => any(y.eq(i), y.eq(j))))),
      all(P.size.eq(0), any(i.in(X), j.in(X))),
    ),
);
const closes = define((i: Cell, j: Cell, _c: Cell) => j.in(pieceDef(i)));
const joins = define((c: Cell, i: Cell, j: Cell) =>
  all(not(numbered(c)), not(meets(i, j))),
);
const bothBreak = define((c: Cell, i: Cell, j: Cell) =>
  any(
    closes(i, j, c),
    joins(c, i, j),
    withPlace(edge(c, i), 1, withPlace(edge(c, j), 1, shortNear(c, i, j))),
  ),
);
const cName = name<never>("c");
const eName = name<never>("e");

export default game({
  game: "path",
  catalog: {
    name: "Path",
    aliases: ["Zip", "Numberlink", "Arukone", "Flow"],
    description: "Path-joining puzzle",
    objective:
      "Draw one line through the numbers in order, or join each pair of like numbers, so that the lines fill the grid and never cross.",
    collection: "own",
    family: "lines",
    similar: "Zip, Numberlink, Arukone, Flow Free®",
  },
  help: {
    rules: `Draw lines through the middles of the squares, never diagonally, using
every square. Lines may not cross or branch, so a square without a
number takes one line in and one out. No line crosses a wall, a thick
bar between squares. What the numbers ask depends on the game mode:

{{rulesets}}`,
    controls: `Drag from square to square to draw a line along the edges you pass. To
change your mind mid-stroke, draw back along its end: the squares you
retrace are taken back. Brushing any other part of the stroke does
nothing, and it carries on once you return to where it reached, so a long
line can be drawn in one stroke. Undo takes a stroke back. A drag from the
loose end of a line you have drawn carries it on, or, back along it, takes
it up. A line stops where it would give a square more lines than it takes,
where you have crossed the edge out, or at a wall. You can also click near
the edge between two squares to draw or remove a line there.

A stroke that starts on a number, or anywhere along a line but its ends,
picks the line up there and draws it again from there on: once it turns
off the old line, the old line ahead is taken up, as far as it went, and
your stroke is drawn in its place. A stroke that only follows the old line
changes nothing. In {{choice:ruleset:0}} the line ahead runs toward the
higher numbers, so a stroke from the 2, or from between the 2 and the 3,
keeps the line back to the 1. Where the numbers do not say which way is
ahead, it is the way your stroke sets off along the line. A number that
still has room for a line keeps the one it has when your stroke sets off
a new way: the stroke is its other line. In
{{choice:ruleset:1}} a stroke from a number replaces the number's whole
line, and one from the middle of a line replaces the side away from the
number it reaches.

Right-click an edge to cross it out, to mark that you are sure no line goes
there, and keep the button down and drag to cross out every edge you pass.
Right-click it again to clear the cross. A wall cannot be crossed out or
cleared. You never need to cross anything out to finish.

The keyboard can also be used. The arrow keys move a cursor. Press Enter to
start a line, move the cursor along the way you want it (moving back along
it takes a step back), and press Enter again to draw it; Space, Escape,
Backspace or Delete abandons it instead.
Holding Ctrl while pressing an arrow key draws or removes the line in that
direction and moves along it, holding Ctrl and Shift together does the same
without moving, and holding Shift alone crosses out or clears the edge in
that direction.

In {{choice:ruleset:0}}, the color runs along the line from the 1 to the
highest number: each stretch of line between two numbers takes a color of its
own, in order round the color wheel, and each number is ringed in the color
of the stretch that leaves it, the highest in that of the stretch that
reaches it. A number's disc fills once the line reaches the numbers either
side of it.

In {{choice:ruleset:1}}, each pair of numbers has a color, ringing both its
numbers, and a line takes that color once it reaches one of them. Colors
repeat on a board with more pairs than colors, and the numbers tell those
pairs apart. A pair's two discs fill with its color once a line joins them.

In both, a line that reaches no number yet has no color. A line turns red
when it breaks the rules already: when it closes into a loop, joins two
numbers that may not meet, or ends at a square that can take no further
line, each of its other sides crossed out or leading to a square that has
all its lines. In {{choice:ruleset:0}} two
numbers that may not meet are two that are not one apart, such as a line
from the 3 that reaches the 5 before the 4, and in {{choice:ruleset:1}} two
different numbers.`,
    sections: [
      {
        heading: "When it is solved",
        body: `The puzzle is solved when every square has its lines and they join the
numbers as the mode asks. Every puzzle has exactly one solution, and none
needs a guess.`,
      },
    ],
    origins: `{{choice:ruleset:0}} is the puzzle LinkedIn publishes daily as *Zip*.
{{choice:ruleset:1}} is Nikoli's *Numberlink*, also published as *Arukone*,
and played by many as *Flow Free*. Simon Tatham wrote a generator for it but
never a game; this one fills every square, as Flow Free does.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons only
from the numbers, the walls and the lines and crosses you have drawn, so it
carries on from wherever you are, as long as none of those is wrong; if one
is, it asks you to fix the highlighted mistakes first.

${hintMarks}

An edge beside a square that already has all its lines can never take
another, and neither can an edge whose line would join two numbers that may
not meet, whether the numbers sit beside it or lines lead to them from it.
In {{choice:ruleset:0}}, neither can an edge whose line would close a loop.
The hint counts all of these as closed without asking you to cross them out,
and most steps are then one rule at work: a square with only as many open
edges left as it still needs lines takes a line on each of them.

On Normal boards a step sometimes looks at what a line would do, drawing it
thin. A line breaks the board if it leaves a square a dead end or cut off,
closes a loop, or joins two numbers that may not meet. An edge whose line
would break the board is crossed out. A square that needs two more lines and
has three open edges left takes the third if lines on the other two would
break the board.

On Tricky boards a square that needs two more lines and has all four edges
open has to be weighed whole. If lines on any two of three of its edges would
break the board, the fourth takes a line; and an edge whose line would break
the board beside any of the square's other edges is crossed out. Each way is
looked at on the board as it stands, so nothing needs following further.`,
    callouts: [
      rule(
        { for: from({ c: allCells }).where(({ c }) => not(numbered(c))) },
        ({ c }) => ({
          marks: { outline: { ends: nearest(c) } },
          says: say`
            a line joins ${outline(marked("ends"), "two numbers")}, and passes
            through no other number between them
          `,
        }),
      ),
      rule(
        { for: from({ c: allCells }).where(({ c }) => not(numbered(c))) },
        ({ c }) => ({
          marks: { outline: { square: setOf(c) } },
          says: say`
            a line goes in and out of ${outline(marked("square"), "a square without a number")}
          `,
        }),
      ),
    ],
  },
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
    shortNear,
    dead: deadDef,
    leavesDead,
    cutsOff,
    ruled,
    bothBreak,
  },
  breaks: {
    closes: {
      when: closes,
      terms: { circuit: pieceDef(name<never>("i")).plus(setOf(name<never>("c"))) },
      look: say`make a loop of ${outline(marked("circuit"), "the outlined squares")}`,
    },
    joins: {
      when: joins,
      terms: {
        twoNums: nearest(name<never>("i")).plus(nearest(name<never>("j"))),
        n1: nearest(name<never>("i"))
          .plus(nearest(name<never>("j")))
          .min((p) => numberClue.at(p)),
        n2: nearest(name<never>("i"))
          .plus(nearest(name<never>("j")))
          .max((p) => numberClue.at(p)),
      },
      look: say`
        join ${outline(
          marked("twoNums"),
          say`the outlined ${name<never>("n1")} to the ${name<never>("n2")}`,
        )}
      `,
    },
    stuck: {
      when: stuck,
      terms: {
        sq: name<never>("t"),
        dead: deadDef(name<never>("t")),
        hasNum: numbered(name<never>("t")),
        num: from({ k: setOf(name<never>("t")) })
          .where(({ k }) => numbered(k))
          .sum(({ k }) => numberClue.at(k)),
      },
      look: when(
        name<never>("dead"),
        say`
          leave ${outline(
            marked("sq"),
            say`
              the outlined ${when(name<never>("hasNum"), say`${name<never>("num")}`, "square")}
            `,
          )} a dead end
        `,
        say`
          cut off ${outline(
            marked("sq"),
            say`
              the outlined ${when(name<never>("hasNum"), say`${name<never>("num")}`, "square")}
            `,
          )}
        `,
      ),
    },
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
              .eq(numOf(2).minus(stepDef)),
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
    boards: ["6x6z", "6x9z", "7x9z", "5x5", "7x7", "8x12", "10x15"],
    boardTiers: {
      "6x6z": ["Easy", "Normal"],
      "6x9z": ["Easy", "Normal"],
      "7x9z": ["Easy", "Tricky"],
      "5x5": ["Easy", "Normal"],
      "7x7": ["Easy", "Tricky"],
      "8x12": ["Easy", "Tricky"],
      "10x15": ["Easy", "Tricky"],
    },
    defaultTier: "Normal",
    hintMarks: {
      ring: "the edges the step decides, drawn as the line or cross it asks for.",
      outline: "the squares it reasons from, and the edges it tries lines on.",
    },
  },
  settings: {
    ruleset: {
      kind: "choice",
      gives: "size",
      default: 1,
      choices: [
        {
          name: "Path",
          code: "z",
          rule: "The numbers run from 1 up. Draw one line from the 1 to the highest number, passing the numbers in order.",
        },
        {
          name: "Pairs",
          code: "",
          rule: "Every number is on two squares. Join each pair with a line of its own.",
          bounds: {
            tiers: {
              Normal: { none: ["3x3", "3x4", "3x5"] },
              Tricky: { none: ["3x3", "3x4", "3x5", "4x4", "4x5"] },
              Unreasonable: { none: ["3x3", "3x4", "3x5", "4x4"] },
            },
          },
        },
      ],
    },
  },
  deal: {
    answer:
      "Pairs: paths laid at random, cut where the ladder stops short and joined where it still finishes at the tier; Path: one path through every square",
    number:
      "each path's two ends in Pairs; in Path the ends and as many squares along it as the tier needs",
    wall: "in Path, edges off the path the board needs at its tier",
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
  tierLetters: "entu",
  tiers: ["Easy", "Normal", "Tricky", "Unreasonable"],
  names: {
    forced: "a square with no edge to spare",
    lineBreaks: "a line that would break the board",
    pairBreaks: "two lines breaking the board",
    weighed: "a square weighed whole",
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
        says: told(
          {
            c,
            n,
            t: takes(c),
            hasNum: numbered(c),
            num: from({ k: setOf(c) })
              .where(({ k }) => numbered(k))
              .sum(({ k }) => numberClue.at(k)),
            multi: { supplied: "several" },
          },
          ({ t, hasNum, num, multi }) => ({
            marks: {},
            wordings: [
              {
                when: t.eq(1),
                look: say`
                  ${outline(
                    c,
                    say`the outlined ${when(hasNum, say`${num}`, "square")}`,
                  )} has only one edge left for its line
                `,
                move: say`
                  ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
                `,
              },
              {
                when: n.eq(2),
                look: say`
                  ${outline(
                    c,
                    say`the outlined ${when(hasNum, say`${num}`, "square")}`,
                  )} has only two edges left for its two lines
                `,
                move: say`
                  ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
                `,
              },
              {
                look: say`
                  ${outline(
                    c,
                    say`the outlined ${when(hasNum, say`${num}`, "square")}`,
                  )} has only one edge left for its second line
                `,
                move: say`
                  ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
                `,
              },
            ],
          }),
        ),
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
            all(live(a, b), any(closes(a, b, a), withPlace(e, 1, shortNear(a, b, b)))),
          ),
      },
      ({ e }) => ({
        conclude: place(e, 2),
        says: {
          terms: { e },
          marks: {},
          look: say`a line on ${ring("this edge", "these edges")} would ${broke}`,
          move: say`it must be crossed out`,
          reads: true,
        },
      }),
    ),
    rule(
      {
        id: "pairBreaks",
        tier: "Normal",
        for: from({ c: allCells })
          .where(({ c }) => takes(c).minus(lines(c)).eq(2))
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ U }) => U.size.eq(3))
          .in(({ U }) => ({ k: U }))
          .let(({ U, k }) => ({ I: U.minus(setOf(k)) }))
          .let(({ I }) => ({ i: nth(I, 0) }))
          .let(({ I }) => ({ j: nth(I, 1) }))
          .where(({ c, i, j }) => bothBreak(c, i, j)),
      },
      ({ c, k, i, j }) => ({
        conclude: place(edge(c, k), 1),
        says: {
          terms: { c },
          marks: { outline: { edge: setOf(edge(c, i), edge(c, j)) } },
          look: say`
            lines on both ${outline(marked("edge"), "outlined edges")} would ${broke}
          `,
          move: say`${ring("this edge", "these edges")} must be a line`,
        },
      }),
    ),
    rule(
      {
        id: "weighed",
        tier: "Tricky",
        for: from({ c: allCells })
          .where(({ c }) => takes(c).minus(lines(c)).eq(2))
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ U }) => U.size.eq(4))
          .let(({ c, U }) => ({
            A: from({ i: U })
              .in(() => ({ j: U }))
              .where(({ i, j }) =>
                all(index(i, U).eq(0), index(j, U).gt(0), bothBreak(c, i, j)),
              )
              .set(({ j }) => j),
          }))
          .let(({ c, U }) => ({
            B: from({ i: U })
              .in(() => ({ j: U }))
              .where(({ i, j }) =>
                all(index(i, U).gt(0), index(i, U).lt(index(j, U)), bothBreak(c, i, j)),
              )
              .set(({ i, j }) => first(U.minus(setOf(nth(U, 0), i, j)))),
          }))
          .let(({ U, A, B }) => ({
            N: U.where((y) =>
              any(
                all(index(y, U).eq(0), A.size.lt(3)),
                all(
                  index(y, U).gt(0),
                  any(
                    y.notIn(A),
                    from({ m: U })
                      .where(({ m }) => all(index(m, U).gt(0), m.ne(y)))
                      .some(({ m }) => m.notIn(B)),
                  ),
                ),
              ),
            ),
          }))
          .let(({ U, A, B, N }) => ({
            P: N.where((y) =>
              any(
                all(index(y, U).eq(0), B.size.eq(3)),
                all(
                  index(y, U).gt(0),
                  y.in(B),
                  from({ m: U })
                    .where(({ m }) => all(index(m, U).gt(0), m.ne(y)))
                    .every(({ m }) => m.in(A)),
                ),
              ),
            ),
          }))
          .let(({ U, N }) => ({ X: U.minus(N) }))
          .where(({ N, P, X }) => any(N.size.eq(0), P.size.gt(0), X.size.gt(0))),
      },
      ({ c, U, N, P, X }) => ({
        conclude: all(
          N.size.gt(0),
          P.every((y) => place(edge(c, y), 1)),
          P.size.eq(0).implies(X.every((y) => place(edge(c, y), 2))),
        ),
        says: told(
          {
            c,
            U,
            P,
            X,
            single: P.size.eq(1),
            twin: P.size.eq(2),
            hasNum: numbered(c),
            num: from({ k: setOf(c) })
              .where(({ k }) => numbered(k))
              .sum(({ k }) => numberClue.at(k)),
            why: setOf(c)
              .count((k) =>
                from({ i: U })
                  .in(() => ({ j: U }))
                  .where(({ i, j }) => index(i, U).lt(index(j, U)))
                  .some(({ i, j }) => all(ruled(i, j, P, X), closes(i, j, k))),
              )
              .plus(
                numOf(2).times(
                  setOf(c).count((k) =>
                    from({ i: U })
                      .in(() => ({ j: U }))
                      .where(({ i, j }) => index(i, U).lt(index(j, U)))
                      .some(({ i, j }) =>
                        all(
                          ruled(i, j, P, X),
                          not(closes(i, j, k)),
                          not(joins(k, i, j)),
                          withPlace(
                            edge(k, i),
                            1,
                            withPlace(edge(k, j), 1, cutsOff(k, i, j)),
                          ),
                        ),
                      ),
                  ),
                ),
              )
              .plus(
                numOf(4).times(
                  setOf(c).count((k) =>
                    from({ i: U })
                      .in(() => ({ j: U }))
                      .where(({ i, j }) => index(i, U).lt(index(j, U)))
                      .some(({ i, j }) =>
                        all(
                          ruled(i, j, P, X),
                          not(closes(i, j, k)),
                          not(joins(k, i, j)),
                          withPlace(
                            edge(k, i),
                            1,
                            withPlace(edge(k, j), 1, leavesDead(k, i, j)),
                          ),
                        ),
                      ),
                  ),
                ),
              )
              .plus(
                numOf(8).times(
                  setOf(c).count((k) =>
                    from({ i: U })
                      .in(() => ({ j: U }))
                      .where(({ i, j }) => index(i, U).lt(index(j, U)))
                      .some(({ i, j }) =>
                        all(ruled(i, j, P, X), not(closes(i, j, k)), joins(k, i, j)),
                      ),
                  ),
                ),
              ),
            multi: { supplied: "several" },
          },
          ({ single, twin, hasNum, num, why, multi }) => ({
            marks: { outline: { edge: U.minus(P).map((y) => edge(c, y)) } },
            wordings: [
              {
                when: single,
                look: say`
                  lines on any two of ${outline(marked("edge"), "the outlined edges")}
                  would ${firstFit(
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a square a dead end",
                      "join numbers that may not meet",
                    ),
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a dead end",
                      "join numbers wrongly",
                    ),
                    "break a rule",
                  )}
                `,
                move: say`
                  ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
                `,
              },
              {
                when: twin,
                look: say`
                  lines on any other two edges of ${outline(
                    c,
                    say`the outlined ${when(hasNum, say`${num}`, "square")}`,
                  )} would ${firstFit(
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a square a dead end",
                      "join numbers that may not meet",
                    ),
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a dead end",
                      "join numbers wrongly",
                    ),
                    "break a rule",
                  )}
                `,
                move: say`
                  ${ring("this edge", "these edges")} must be ${when(multi, "lines", "a line")}
                `,
              },
              {
                look: say`
                  a line on ${ring("this edge", "these edges")} and any other edge of ${outline(
                    c,
                    say`the outlined ${when(hasNum, say`${num}`, "square")}`,
                  )} would ${firstFit(
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a square a dead end",
                      "join numbers that may not meet",
                    ),
                    oneOf(
                      why,
                      "close a loop",
                      "cut a square off",
                      "leave a dead end",
                      "join numbers wrongly",
                    ),
                    "break a rule",
                  )}
                `,
                move: say`it must be crossed out`,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
