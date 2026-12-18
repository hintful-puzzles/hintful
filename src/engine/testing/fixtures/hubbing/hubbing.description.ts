import {
  adj4,
  adj8,
  crossedBy,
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
  clue as clueOf,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { count } from "../../../../language/kinds.ts";
import { outline, plural, ring, say, type Words } from "../../../../language/say.ts";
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

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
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
const takes = define((c: Cell) =>
  from({ k: setOf(c) })
    .where(({ k }) => hub(k))
    .sum(({ k }) => numberClue.at(k)),
);
const spare = define((c: Cell) => lines(c).lt(takes(c)));
const allCells = name<SetOf<"cell">>("cells");
const blocked = define(
  (e: Term<"edge">): Bool =>
    from({ c: allCells })
      .where(({ c }) => blockClue.at(c).ne(none))
      .some(({ c }) => all(end1(e).in(adj4(c)), end2(e).in(adj4(c)))),
);
const hubs = define(allCells.count((y) => hub(y)));
const open = define((S: Term<SetOf<"edge">>) => S.where((e) => not(known(e))));
const crossed = define((e: Term<"edge">) =>
  all(crossedBy(e).ne(none), call<"num">("value", crossedBy(e)).eq(1)),
);
const live = define((a: Cell, b: Cell) =>
  all(not(known(edge(a, b))), spare(a), spare(b), not(crossed(edge(a, b)))),
);
const free = define((c: Cell) =>
  adj8(c).where((y) => all(not(known(edge(c, y))), spare(y), not(crossed(edge(c, y))))),
);
const clueGroup = () => from({ c: allCells }).where(({ c }) => hub(c));
const allEdges = name<SetOf<"edge">>("edges");
const cName = name<never>("c");

export default game({
  game: "hubbing",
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
  define: { hub, takes, lines, spare, blocked, hubs, open, crossed, live, free },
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
    boards: ["3x3", "4x4"],
    hintMarks: {
      ring: "the spokes the step decides.",
      outline: "the hubs the step reasons from.",
    },
  },
  deal: {
    answer: "a full set of lines thinned while the board keeps one answer",
    number: "each hub's lines in the answer",
    block: "none; a board's ID may hold one, as an X",
    tier: "one of the tiers",
    sample: { thinned: { value: 1 }, rest: 2 },
  },
  id: [{ cells: "number", marks: { X: "block" } }],
  tiers: ["Easy", "Unreasonable"],
  names: {
    saturation: "a hub needing every free spoke",
    twoOnes: "two 1-hubs cut off together",
    exhaustion: "a hub with all its lines",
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
  ],
});
