import {
  adj4,
  adj8,
  at,
  crossedBy,
  edge,
  end1,
  end2,
  known,
  place,
  range,
  through,
  v,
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
import { count } from "../../language/kinds.ts";
import {
  broke,
  marked,
  outline,
  plural,
  ring,
  say,
  type Words,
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
  withPlace,
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 100 });
const h = parameter({ min: 2, max: 100 });
const numberClue = clueOf({
  at: "cell",
  value: range(0, 8),
  means: adj8(its.at)
    .map((y) => edge(its.at, y))
    .count((e) => call<"num">("value", e).eq(1))
    .eq(its.v),
});
const lines = define((c: Cell) =>
  adj8(c).count((y) => call<"num">("value", edge(c, y)).eq(1)),
);
const blockClue: ClueKind<"cell"> = clueOf({
  at: "cell",
  value: range(0, 0),
  means: lines(its.at).eq(0),
});
const none = name<never>("none");
const hub = define((c: Cell) => all(numberClue.at(c).ne(none), numberClue.at(c).gt(0)));
const allCells = name<SetOf<"cell">>("cells");
const blocked = define(
  (e: Term<"edge">): Bool =>
    from({ c: allCells })
      .where(({ c }) => blockClue.at(c).ne(none))
      .some(({ c }) => all(end1(e).in(adj4(c)), end2(e).in(adj4(c)))),
);
const takes = define((c: Cell) =>
  from({ k: setOf(c) })
    .where(({ k }) => hub(k))
    .sum(({ k }) => numberClue.at(k)),
);
const spare = define((c: Cell) => lines(c).lt(takes(c)));
const crossed = define((e: Term<"edge">) =>
  all(crossedBy(e).ne(none), call<"num">("value", crossedBy(e)).eq(1)),
);
const live = define((a: Cell, b: Cell) =>
  all(not(known(edge(a, b))), spare(a), spare(b), not(crossed(edge(a, b)))),
);
const ways = define((c: Cell) => adj8(c).where((y) => live(c, y)));
const free = define((c: Cell) =>
  adj8(c).where((y) => all(not(known(edge(c, y))), spare(y), not(crossed(edge(c, y))))),
);
const open = define((S: Term<SetOf<"edge">>) => S.where((e) => not(known(e))));
const allEdges = name<SetOf<"edge">>("edges");
const group = define((c: Cell) =>
  through(
    c,
    allEdges.where((e) => call<"num">("value", e).eq(1)),
  ).where((k) => hub(k)),
);
const hubs = define(allCells.count((y) => hub(y)));
const short = define((c: Cell) =>
  from({})
    .let(() => ({ n: takes(c).minus(lines(c)) }))
    .where(({ n }) => n.gt(0))
    .some(({ n }) => free(c).size.lt(n)),
);
const stranded = define((c: Cell) =>
  all(
    not(spare(c)),
    group(c).every((k) => not(spare(k))),
    group(c).size.lt(hubs),
  ),
);
const broken = define((c: Cell) =>
  any(
    short(c),
    adj8(c).some((s) => short(s)),
    stranded(c),
  ),
);
const clueGroup = () => from({ c: allCells }).where(({ c }) => hub(c));
const brokeShort = name<never>("brokeShort");
const bnName = name<never>("bn");
const cName = name<never>("c");

export default game({
  game: "spokes",
  catalog: {
    name: "Spokes",
    description: "Wheel-connecting puzzle",
    objective: "Connect all hubs using horizontal, vertical and diagonal lines.",
    collection: "unreleased",
    family: "lines",
  },
  help: {
    rules: `Draw lines between the numbered hubs, following these rules:

1. You can only draw a line starting from a hub's point. If there is no point visible, you cannot draw a line.
2. Only one line can be drawn between two hubs.
3. The number indicates the amount of lines starting from a hub.
4. Lines cannot cross each other.
5. All hubs must form a single connected group.`,
    controls: `Each hub has a dot on its rim toward every hub it can join.

${controls}

You can also drag from one hub to another: with the left button to draw the line between them, or with the right button to mark it as unused.

A diagonal line blocks the other diagonal of the same square: while it stands, the crossing's dots show as unused and neither button changes them. A hub that already has all its lines takes no further one until you clear one of them.

A hub is highlighted, its disc standing out from the others, once it carries as many lines as its number asks for. That's a visual reminder only — the hub stays fully editable — and it can be switched off in the game's preferences.`,
    origins: "The inventor of this puzzle type is unknown.",
    hints: `**Hint** explains the next step rather than simply making it. It reasons
only from the numbers, your lines and the dots you have marked as unused,
so it carries on from wherever you are, as long as none of those is
wrong; if one is, it asks you to fix the highlighted mistakes first.

${hintMarks}

In the hint's words, a *spoke* is one of a hub's dots, the start of a line
it could draw, and a *free* spoke is one that is neither a line yet nor
ruled out. A spoke toward a hub that already has all its lines, or across
a diagonal line, counts as ruled out without your marking it.

Most steps are the rules at work. A hub with just as many free spokes as
it still needs lines must use them all, and a line joining two 1-hubs
would leave that pair cut off from everything else. When those run out,
which on **Normal** boards they do, the hint looks at what one spoke would
do the other way, on the board as it stands. Drawn as a line, the hubs it
fills can take no more lines; ruled out, a hub it leaves with no spoke to
spare must draw all its others. If that would leave the outlined hub too
few spokes for its number, or strand the outlined hubs in a group of their
own, the spoke must be the other way.

Every hint is a deduction you could have made from what is on the board.
On an **Unreasonable** board there may come a point where no deduction is
left and the only way on is to try something and see whether it works —
that is what [the difficulty name means](features#difficulty). The hint
says so rather than guessing for you: save your position, try it, and
undo if it breaks.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(numberClue) })
            .let(({ k }) => ({ c: at(k) }))
            .where(({ k }) => v(k).eq(clues(numberClue).max((j) => v(j)))),
        },
        ({ c }) => ({
          marks: { outline: { hub: setOf(c) } },
          says: say`
            the number on ${outline(marked("hub"), "a hub")} counts the lines
            from it
          `,
        }),
      ),
    ],
  },
  produces: "lines",
  sizes: { w, h },
  space: { grid: { w, h }, edges: "king", units: [] },
  answer: {
    value: {
      sort: "edge",
      domain: range(1, 2).where((d) =>
        any(d.eq(2), all(hub(end1(cName)), hub(end2(cName)), not(blocked(cName)))),
      ),
    },
  },
  define: {
    hub,
    blocked,
    takes,
    lines,
    spare,
    crossed,
    live,
    ways,
    free,
    open,
    group,
    hubs,
    broken,
  },
  breaks: {
    short: {
      when: short,
      terms: { starved: setOf(name<never>("c")), bn: takes(name<never>("c")) },
      look: say`
        leave ${outline(
          marked("starved"),
          say`the outlined ${name<never>("bn")}`,
        )} too few spokes
      `,
    },
    stranded: {
      when: stranded,
      terms: { sealed: group(name<never>("c")) },
      look: say`strand ${outline(marked("sealed"), "the outlined hubs")}`,
    },
  },
  rules: {
    uncrossed: from({ e: allEdges })
      .where(({ e }) => crossedBy(e).ne(none))
      .every(({ e }) =>
        any(call<"num">("value", e).eq(2), call<"num">("value", crossedBy(e)).eq(2)),
      ),
    joined: from({})
      .let(() => ({ L: allEdges.where((e) => call<"num">("value", e).eq(1)) }))
      .in(() => ({ a: allCells }))
      .where(({ a }) => hub(a))
      .in(() => ({ b: allCells }))
      .where(({ b }) => hub(b))
      .every(({ L, a, b }) => b.in(through(a, L))),
  },
  shape: [
    from({ c: allCells })
      .where(({ c }) => not(hub(c)))
      .every(({ c }) => lines(c).eq(0)),
  ],
  clues: { number: numberClue, block: blockClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "mark it unused", key: "X", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    lines: { takes: takes(cName) },
    hubs: {
      clue: "number",
      satisfied: {
        kw: "mark-satisfied",
        name: "Highlight hubs once their spoke count is met",
      },
    },
    boards: ["4x4", "5x7"],
    default: "5x7",
    bounds: { tiers: { Unreasonable: { none: ["2x2", "2x3", "2x4"] } } },
    hintMarks: {
      ring: "each spoke the step decides: a line in the hint color is one to draw, and a ring round a dot on a hub's rim is a spoke that must be unused, which you mark on that dot, as described above.",
      outline: "the hubs the step reasons from, with a halo in a second color.",
    },
  },
  deal: {
    answer:
      "every line side by side and one diagonal of each square of four, drawn, then each taken away in a shuffled order where every hub keeps a line and the board still has one answer at the tier",
    number: "each hub's lines in the answer",
    block: "none; a board's ID may hold one, as an X",
    tier: "one of the tiers",
    sample: { thinned: { value: 1 }, rest: 2 },
  },
  id: [{ cells: "number", marks: { X: "block" } }],
  tierLetters: "eth",
  tiers: ["Easy", "Normal", "Unreasonable"],
  names: {
    saturation: "a hub needing every free spoke",
    twoOnes: "two 1-hubs cut off together",
    exhaustion: "a hub with all its lines",
    lineBreaks: "a line that would break the board",
    spareBreaks: "a hub with one spoke to spare",
  },
  techniques: [
    count.exact({
      as: "saturation",
      tier: "Easy",
      group: clueGroup(),
      with: ({ c }) => ({
        set: free(c).map((y) => edge(c, y)),
        need: takes(c).minus(lines(c)),
        fill: 1,
        mark: (words: Words) => outline(words),
        marks: { outline: setOf(c), reads: setOf(c).plus(free(c)) },
        unit: say`this ${name<never>("clue")}`,
        items: plural(name<never>("n"), "line", "lines"),
        slots: say`free ${plural(name<never>("n"), "spoke", "spokes")}`,
        fillWord: "must be a line",
      }),
      says: ({ c, n }) => ({ terms: { c, clue: takes(c), placed: n.lt(takes(c)) } }),
    }),
    rule(
      {
        id: "twoOnes",
        tier: "Easy",
        for: from({})
          .let(() => ({ N: hubs }))
          .where(({ N }) => N.gt(2))
          .in(() => ({ e: allEdges }))
          .let(({ e }) => ({ a: end1(e) }))
          .let(({ e }) => ({ b: end2(e) }))
          .where(({ a, b }) => all(takes(a).eq(1), takes(b).eq(1), live(a, b))),
      },
      ({ e, a, b }) => ({
        conclude: place(e, 2),
        says: {
          terms: { a, b },
          marks: { outline: setOf(a, b), reads: setOf(a, b) },
          look: say`
            Connecting ${outline("the outlined 1-hubs")} would strand them from
            the rest
          `,
          move: say`${ring("this spoke", "these spokes")} must be unused`,
        },
      }),
    ),
    count.met({
      as: "exhaustion",
      tier: "Easy",
      group: clueGroup(),
      with: ({ c }) => ({
        set: free(c).map((y) => edge(c, y)),
        need: takes(c).minus(lines(c)),
        rest: 2,
        mark: (words: Words) => outline(words),
        marks: { outline: setOf(c), reads: setOf(c).plus(free(c)) },
        unit: say`this ${name<never>("clue")}`,
        has: plural(
          name<never>("clue"),
          "its line",
          say`all ${name<never>("clue")} of its lines`,
        ),
        items: plural(name<never>("n"), "line", "lines"),
        restWord: "must be unused",
      }),
      says: ({ c, n }) => ({ terms: { c, clue: takes(c), placed: n.lt(takes(c)) } }),
    }),
    rule(
      {
        id: "lineBreaks",
        tier: "Normal",
        for: from({ e: allEdges })
          .let(({ e }) => ({ a: end1(e) }))
          .let(({ e }) => ({ b: end2(e) }))
          .where(({ e, a, b }) =>
            all(live(a, b), withPlace(e, 1, any(broken(a), broken(b)))),
          ),
      },
      ({ e, a, b }) => ({
        conclude: place(e, 2),
        says: {
          terms: { e },
          marks: { reads: setOf(a, b) },
          look: say`Drawing ${ring("this line")} would ${broke}`,
          move: say`rule it out`,
        },
      }),
    ),
    rule(
      {
        id: "spareBreaks",
        tier: "Normal",
        for: from({ c: allCells })
          .let(({ c }) => ({ U: ways(c) }))
          .where(({ c, U }) =>
            all(spare(c), U.size.eq(takes(c).minus(lines(c)).plus(1))),
          )
          .in(({ U }) => ({ y: U }))
          .let(({ c, U, y }) => ({
            H: from({ x: U })
              .where(({ x }) => x.ne(y))
              .set(({ x }) => edge(c, x)),
          }))
          .where(({ c, U, y, H }) =>
            all(
              not(known(edge(c, y))),
              withPlace(
                H,
                1,
                any(
                  broken(c),
                  from({ x: U })
                    .where(({ x }) => x.ne(y))
                    .some(({ x }) => broken(x)),
                ),
              ),
            ),
          ),
      },
      ({ c, y }) => ({
        conclude: place(edge(c, y), 1),
        says: told({ c, filled: setOf(c), fn: takes(c) }, ({ filled, fn }) => ({
          marks: { reads: setOf(c, y) },
          wordings: [
            {
              when: all(brokeShort, bnName.eq(fn)),
              look: say`
                Ruling ${ring("this spoke", "these spokes")} out would fill ${outline(filled, say`one outlined ${fn}`)}
                and leave ${outline(
                  marked("starved"),
                  say`the other ${name<never>("bn")}`,
                )} too few spokes
              `,
            },
            {
              look: say`
                Ruling ${ring("this spoke", "these spokes")} out would fill ${outline(filled, say`the outlined ${fn}`)}
                and ${broke}
              `,
            },
          ],
          move: say`it must be a line`,
        })),
      }),
    ),
  ],
});
