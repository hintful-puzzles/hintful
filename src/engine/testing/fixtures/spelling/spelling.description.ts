import {
  adj4,
  edge,
  end1,
  end2,
  first,
  known,
  place,
  range,
} from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  parameter,
} from "../../../../language/game.ts";
import { numeral, outline, ring, say } from "../../../../language/say.ts";
import {
  all,
  any,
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
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 6 });
const h = parameter({ min: 2, max: 6 });
const wordsSize = parameter({ min: 1, max: 12 });
const trueName = name<"bool">("true");
const letterClue = clue({ at: "cell", value: range(1, 26), means: trueName });
const none = name<never>("none");
const open = define((c: Cell) => letterClue.at(c).ne(none));
const kName = name<never>("k");
const allCells = name<SetOf<"cell">>("cells");
const lengthsClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { len: { value: range(3, 8) }, num: { value: range(1, 12) } },
  means: allCells
    .count((c) => open(c))
    .ge(call<"num">("len", kName).times(call<"num">("num", kName))),
});
const trailClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { pos: { at: "cell", value: range(0, 8) } },
  means: from({ x: allCells })
    .where(({ x }) => call<"num">("pos", kName, x).gt(0))
    .every(({ x }) =>
      all(
        open(x),
        any(
          call<"num">("pos", kName, x).eq(1),
          adj4(x).some((y) =>
            call<"num">("pos", kName, y).eq(call<"num">("pos", kName, x).minus(1)),
          ),
        ),
      ),
    ),
});
const lined = define((e: Term<"edge">) =>
  any(call<"num">("value", e).eq(1), call<"num">("value", e).eq(3)),
);
const lines = define((c: Cell) => adj4(c).count((y) => lined(edge(c, y))));
const runs = define((x: Cell, y: Cell) =>
  any(
    all(x.eq(end1(edge(x, y))), call<"num">("value", edge(x, y)).eq(1)),
    all(x.eq(end2(edge(x, y))), call<"num">("value", edge(x, y)).eq(3)),
  ),
);
const size = define((k: Num) => allCells.count((x) => call<"num">("pos", k, x).gt(0)));
const follows = define((k: Term<"clue board">, x: Cell, y: Cell) =>
  all(
    call<"num">("pos", k, x).gt(0),
    call<"num">("pos", k, y).eq(call<"num">("pos", k, x).plus(1)),
  ),
);
const joins = define((k: Term<"clue board">, x: Cell, y: Cell) =>
  any(follows(k, x, y), follows(k, y, x)),
);
const fits = define((k: Term<"clue board">) =>
  from({ x: allCells })
    .where(({ x }) => call<"num">("pos", k, x).gt(0))
    .in(({ x }) => ({ y: adj4(x) }))
    .every(({ x, y }) =>
      all(
        follows(k, x, y).implies(
          all(call<"num">("value", edge(x, y)).ne(2), not(runs(y, x))),
        ),
        any(joins(k, x, y), not(lined(edge(x, y)))),
      ),
    ),
);

export default game({
  game: "spelling",
  produces: "regions",
  sizes: { w, h, words: wordsSize },
  settings: {
    words: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "words",
      name: "Words",
      doc: "How many words the letters divide into.",
      min: 1,
      max: 12,
      default: 2,
      noBoard: any(
        num(30).times(wordsSize).gt(num(8).times(w).times(h)),
        num(80).times(wordsSize).lt(num(6).times(w).times(h)),
      ),
    },
  },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: { value: { sort: "edge", domain: range(1, 3) } },
  define: { open, lined, lines, runs, size, follows, joins, fits },
  shape: [
    from({ c: allCells })
      .where(({ c }) => not(open(c)))
      .every(({ c }) => lines(c).eq(0)),
    from({ c: allCells })
      .where(({ c }) => open(c))
      .every(({ c }) =>
        clues(trailClue).some((k) => all(call<"num">("pos", k, c).gt(0), fits(k))),
      ),
  ],
  clues: { letter: letterClue, lengths: lengthsClue, trail: trailClue },
  rules: {
    count: clues(lengthsClue)
      .sum((k) => call<"num">("num", k))
      .eq(wordsSize),
  },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "draw a line", key: "L", paint: "line" },
      2: { does: "cross it out", key: "X", paint: "cross" },
      3: { does: "draw a line the other way", key: "B", paint: "line" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    lines: { takes: num(2) },
    trace: { back: 3 },
    boxes: "trail",
    dictionary: { of: "trail", fits: fits(kName) },
    plain: ["letter"],
    boards: ["2x3n1", "4x4n3"],
    hintMarks: {
      ring: "the edges the step decides.",
      outline: "the square the step reasons from.",
    },
  },
  deal: {
    answer: "words of the common list laid at random as trails on the grid",
    letter: "the words' letters",
    lengths: "every word's length",
    trail: "every trail of the letters that spells a word of a listed length",
    spelled: { trail: { letters: "letter", lengths: "lengths" } },
    sample: {
      words: {
        forth: 1,
        back: 3,
        letters: "letter",
        lengths: "lengths",
        count: "words",
        cover: [0.6, 0.8],
      },
      rest: 2,
    },
  },
  id: [{ repeated: "lengths" }, { letterRuns: "letter", before: "," }],
  tiers: ["Easy"],
  names: { onlyWord: "the words through a letter" },
  techniques: [
    rule(
      {
        id: "onlyWord",
        tier: "Easy",
        for: from({ c: allCells })
          .where(({ c }) => open(c))
          .let(({ c }) => ({
            T: clues(trailClue).where((k) =>
              all(call<"num">("pos", k, c).gt(0), fits(k)),
            ),
          })),
      },
      ({ c, T }) => ({
        conclude: all(
          T.size.gt(0),
          from({ x: allCells })
            .where(({ x }) => call<"num">("pos", first(T), x).gt(0))
            .in(({ x }) => ({ y: adj4(x) }))
            .where(({ x, y }) =>
              all(
                not(known(edge(x, y))),
                any(
                  T.every((k) => follows(k, x, y)),
                  T.every((k) =>
                    all(call<"num">("pos", k, x).gt(0), not(joins(k, x, y))),
                  ),
                ),
              ),
            )
            .every(({ x, y }) =>
              all(
                T.every((k) => follows(k, x, y)).implies(
                  x.eq(end1(edge(x, y))).implies(place(edge(x, y), 1)),
                ),
                T.every((k) => follows(k, x, y)).implies(
                  any(x.eq(end1(edge(x, y))), place(edge(x, y), 3)),
                ),
                any(
                  T.every((k) => follows(k, x, y)),
                  place(edge(x, y), 2),
                ),
              ),
            ),
        ),
        says: told({ c, fitting: { spells: T } }, ({ fitting }) => ({
          marks: { outline: setOf(c) },
          wordings: [
            {
              look: say`
                ${numeral(fitting)} still fitting through ${outline(c, "the outlined letter")},
                ${fitting}, agreeing on ${ring("this edge", "these edges")}
              `,
              move: say`${ring("this edge", "these edges")} must be as shown`,
            },
          ],
        })),
      }),
    ),
  ],
});
