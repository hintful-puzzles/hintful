import {
  adj4,
  edge,
  end1,
  end2,
  first,
  known,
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
  parameter,
} from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  firstFit,
  marked,
  numeral,
  outline,
  plural,
  ring,
  say,
  spelled,
  stripes,
  when,
} from "../../language/say.ts";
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
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 8 });
const h = parameter({ min: 2, max: 8 });
const wordsSize = parameter({ min: 1 });
const trueName = name<"bool">("true");
const letterClue = clue({ at: "cell", value: range(1, 26), means: trueName });
const none = name<never>("none");
const open = define((c: Cell) => letterClue.at(c).ne(none));
const allEdges = name<SetOf<"edge">>("edges");
const pieceDef = define((c: Cell) =>
  through(
    c,
    allEdges.where((e) =>
      any(call<"num">("value", e).eq(1), call<"num">("value", e).eq(3)),
    ),
  ),
);
const kName = name<never>("k");
const allCells = name<SetOf<"cell">>("cells");
const lengthsClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { len: { value: range(3, 8) }, num: { value: range(1, 144) } },
  means: allCells
    .count((c) => all(open(c), pieceDef(c).size.eq(call<"num">("len", kName))))
    .eq(call<"num">("len", kName).times(call<"num">("num", kName))),
});
const size = define((k: Term<"clue board">) =>
  allCells.count((x) => call<"num">("pos", k, x).gt(0)),
);
const trailClue: ClueKind<"board"> = clue({
  at: "board",
  fields: { pos: { at: "cell", value: range(0, 8) } },
  means: all(
    range(1, size(kName)).every((i) =>
      allCells.count((x) => call<"num">("pos", kName, x).eq(i)).eq(1),
    ),
    from({ x: allCells })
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
  ),
});
const lined = define((e: Term<"edge">) =>
  any(call<"num">("value", e).eq(1), call<"num">("value", e).eq(3)),
);
const runs = define((x: Cell, y: Cell) =>
  any(
    all(x.eq(end1(edge(x, y))), call<"num">("value", edge(x, y)).eq(1)),
    all(x.eq(end2(edge(x, y))), call<"num">("value", edge(x, y)).eq(3)),
  ),
);
const lines = define((c: Cell) => adj4(c).count((y) => lined(edge(c, y))));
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
const live = define((a: Cell, b: Cell) =>
  all(not(known(edge(a, b))), lines(a).lt(2), lines(b).lt(2), b.notIn(pieceDef(a))),
);
const allRun = define((T: Term<SetOf<"clue board">>, x: Cell, y: Cell) =>
  T.every((k) => follows(k, x, y)),
);
const filled = define((T: Term<SetOf<"clue board">>, x: Cell) =>
  adj4(x)
    .count((y) =>
      any(
        lined(edge(x, y)),
        T.every((k) => joins(k, x, y)),
      ),
    )
    .ge(2),
);
const noneRun = define((T: Term<SetOf<"clue board">>, x: Cell, y: Cell) =>
  all(
    T.every((k) => all(call<"num">("pos", k, x).gt(0), not(joins(k, x, y)))),
    not(filled(T, x)),
  ),
);
const decides = define((T: Term<SetOf<"clue board">>, x: Cell, y: Cell) =>
  all(live(x, y), any(allRun(T, x, y), noneRun(T, x, y))),
);
const fitting = define(
  (n: Num): Term<SetOf<"clue board">> =>
    clues(trailClue).where((k) => all(size(k).eq(n), fits(k))),
);
const cName = name<never>("c");

export default game({
  game: "wordtrail",
  catalog: {
    name: "Wordtrail",
    aliases: [],
    description: "Word-path puzzle",
    objective:
      "Divide the letters into words, each traced through letters side by side.",
    collection: "own",
    family: "lines",
    similar: "Wend",
  },
  help: {
    rules: `Divide the letters into words. Each word is a trail of letters side by
side, never diagonal, read from its first letter to its last, and every
letter is in exactly one word. The list below the board says how long the words
are: one word for each length listed. The dark squares hold no letter.

The words are everyday English, plurals and other forms included: no
rare words, abbreviations or names.

Every puzzle has exactly one solution, and none needs a guess.`,
    controls: `Drag from letter to letter to draw a word along the trail you pass, in
the order you read it: each line has an arrow pointing to the next
letter, and a ring marks the word's first letter. To change your mind
mid-stroke, draw back along its end: the letters you retrace are taken
back. Undo takes a stroke back. A drag from the last letter of a word you
have drawn carries it on, and a drag that ends on a word's first letter
joins onto its front, so you can draw the part of a word you are sure of
first and the rest later. A drag that runs only along lines you have
drawn, either way, takes them up. A line stops where it would run into a
word's first letter from another way, into its last letter, or into a
dark square, or would close a loop. A line no word of the board can run
along, the way it points and with the lines beside it, turns red.

You can also click near the edge between two letters to draw a line
there: beside the end of a word, it carries the word on; anywhere else it
points right or down. Click a line pointing right or down to turn it
round, and click it again to remove it.

Right-click the edge between two letters to cross it out, to mark that
you are sure they are not next to each other in a word, and keep the
button down and drag to cross out every edge you pass. Right-click it
again to clear the cross. You never need to cross anything out to
finish.

The keyboard can also be used. The arrow keys move a cursor. Press Enter
to start a word, move the cursor along the way you want it, and press
Enter again to draw it; Space, Escape, Backspace or Delete abandons it
instead. Holding Ctrl while pressing an arrow key draws the line in
that direction, pointing the way the cursor goes, or removes it, and
moves along it, holding Ctrl and Shift
together does the same without moving, and holding Shift alone crosses
out or clears the edge in that direction.

A trail you have drawn takes a color of its own once its letters, read
the way its arrows point, spell a word of a listed length, and the list
shows it in the same color.

**Dictionary** opens every word the game counts, A to Z, one length at
a time: press a length to see its words. A word you have drawn is
ticked, and one no trail of the letters spells, or whose trails your
lines and crosses rule out, is grayed and marked with a red cross.
Search it, or press **Fits** for the words still to place or **Found**
for those you have drawn; each length's button then counts only those.
Pick a word to light the squares of each trail that still spells it;
a press on the board puts them out.`,
    hints: `**Hint** explains the next step rather than simply making it. It reasons
only from the lines and crosses you have drawn, so it carries on from
wherever you are, as long as none of those is wrong; if one is, it asks
you to fix the highlighted mistakes first.

${hintMarks}

A hint knows every trail on the board that spells a word of a length the
list has, and rules out each one your lines and crosses don't allow:
those are the words the dictionary leaves uncrossed. A step names the words it
reasons from where its sentence has room, and counts them where it has
not; with the dictionary open, it marks them there either way. Its
steps:

- **The words through a letter.** Every letter is in some word, so where
  every word that still fits through a letter reads on the same way from
  one letter to the next, so does the answer.
- **The only words of a length.** Where only as many words of some length
  still fit as the list asks for, they are all words.`,
    callouts: [
      rule({ for: from({ c: allCells }).where(({ c }) => open(c)) }, ({ c }) => ({
        marks: { stripes: { word: pieceDef(c) } },
        says: say`
          ${stripes(marked("word"), "a trail of letters")} spells a word, and
          its length is in the list
        `,
      })),
    ],
  },
  produces: "regions",
  sizes: { w, h, words: wordsSize },
  settings: {
    words: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "words",
      name: "Words",
      doc: "How many words the letters divide into, each 3 to 8 letters long. About a quarter of the squares are dark.",
      words: "{n} words",
      min: 1,
      max: 16,
      default: 4,
      noBoard: any(
        num(30).times(wordsSize).gt(num(8).times(w).times(h)),
        num(80).times(wordsSize).lt(num(6).times(w).times(h)),
      ),
    },
  },
  space: { grid: { w, h }, edges: true, units: [] },
  answer: {
    value: {
      sort: "edge",
      domain: range(1, 3).where((d) =>
        any(d.eq(2), all(open(end1(cName)), open(end2(cName)))),
      ),
    },
  },
  define: {
    open,
    lined,
    runs,
    lines,
    piece: pieceDef,
    size,
    follows,
    joins,
    fits,
    live,
    allRun,
    filled,
    noneRun,
    decides,
    fitting,
  },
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
  implied: {
    onWord: from({ e: allEdges })
      .where(({ e }) => lined(e))
      .every(({ e }) =>
        clues(trailClue).some((k) => all(joins(k, end1(e), end2(e)), fits(k))),
      ),
  },
  breaches: { "shape.1": [] },
  clues: { letter: letterClue, lengths: lengthsClue, trail: trailClue },
  rules: {
    once: from({ k: clues(lengthsClue) })
      .in(() => ({ j: clues(lengthsClue) }))
      .where(({ k, j }) => j.ne(k))
      .every(({ k, j }) => call<"num">("len", j).ne(call<"num">("len", k))),
    total: clues(lengthsClue)
      .sum((k) => call<"num">("len", k).times(call<"num">("num", k)))
      .eq(allCells.count((c) => open(c))),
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
    boards: ["4x4n3", "4x6n4", "5x5n4", "5x7n5", "7x7n6"],
    default: "5x5n4",
    defaultTier: "Normal",
    hintMarks: {
      ring: "the edges the step decides, drawn as the line or cross it asks for.",
      outline: "the letter it reasons from.",
      stripes: "the letters of the words it finds.",
    },
  },
  deal: {
    answer:
      "words of the common list laid at random as trails on the grid, the squares they leave dark",
    letter: "the words' letters",
    lengths: "every word's length",
    trail:
      "every trail of the letters that spells a word of the list of a listed length",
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
  tierLetters: "en",
  tiers: ["Easy", "Normal"],
  names: {
    onlyWord: "the words through a letter",
    onlyLength: "the only words of a length",
  },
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
          }))
          .where(({ T }) =>
            any(
              T.size.eq(0),
              from({ x: allCells })
                .where(({ x }) => call<"num">("pos", first(T), x).gt(0))
                .in(({ x }) => ({ y: adj4(x) }))
                .some(({ x, y }) => decides(T, x, y)),
            ),
          ),
      },
      ({ c, T }) => ({
        conclude: all(
          T.size.gt(0),
          from({ x: allCells })
            .where(({ x }) => call<"num">("pos", first(T), x).gt(0))
            .in(({ x }) => ({ y: adj4(x) }))
            .where(({ x, y }) => decides(T, x, y))
            .every(({ x, y }) =>
              all(
                allRun(T, x, y).implies(
                  x.eq(end1(edge(x, y))).implies(place(edge(x, y), 1)),
                ),
                allRun(T, x, y).implies(
                  any(x.eq(end1(edge(x, y))), place(edge(x, y), 3)),
                ),
                any(allRun(T, x, y), place(edge(x, y), 2)),
              ),
            ),
        ),
        says: told(
          {
            c,
            count: T.size,
            trailWords: { spells: T },
            multi: { supplied: "several" },
          },
          ({ count, trailWords, multi }) => ({
            marks: { outline: setOf(c) },
            wordings: [
              {
                when: count.eq(1),
                look: say`
                  only ${trailWords} still fits through ${outline(c, "the outlined letter")}
                `,
                move: say`${ring("this edge", "these edges")} must be as shown`,
              },
              {
                look: say`
                  ${firstFit(
                    say`only ${trailWords}`,
                    say`just ${numeral(trailWords)} words`,
                  )} still ${plural(trailWords, "fits", "fit")} through ${outline(c, "the outlined letter")}
                  and ${plural(trailWords, "agrees", "agree")} on ${ring("this edge", "these edges")}
                `,
                move: say`${when(multi, "they", "it")} must be as shown`,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "onlyLength",
        tier: "Normal",
        for: from({ j: clues(lengthsClue) })
          .let(({ j }) => ({ T: fitting(call<"num">("len", j)) }))
          .where(({ j, T }) =>
            all(
              T.size.eq(call<"num">("num", j)),
              from({ k: T })
                .in(() => ({ x: allCells }))
                .where(({ k, x }) => call<"num">("pos", k, x).gt(0))
                .in(({ x }) => ({ y: adj4(x) }))
                .some(({ k, x, y }) => decides(setOf(k), x, y)),
            ),
          ),
      },
      ({ j, T }) => ({
        conclude: all(
          from({ k: T })
            .in(() => ({ i: T }))
            .where(({ k, i }) => i.ne(k))
            .in(() => ({ x: allCells }))
            .every(({ k, i, x }) =>
              any(call<"num">("pos", k, x).eq(0), call<"num">("pos", i, x).eq(0)),
            ),
          from({ k: T })
            .in(() => ({ x: allCells }))
            .where(({ k, x }) => call<"num">("pos", k, x).gt(0))
            .in(({ x }) => ({ y: adj4(x) }))
            .where(({ k, x, y }) => decides(setOf(k), x, y))
            .every(({ k, x, y }) =>
              all(
                follows(k, x, y).implies(
                  x.eq(end1(edge(x, y))).implies(place(edge(x, y), 1)),
                ),
                follows(k, x, y).implies(
                  any(x.eq(end1(edge(x, y))), place(edge(x, y), 3)),
                ),
                any(follows(k, x, y), place(edge(x, y), 2)),
              ),
            ),
        ),
        says: told(
          {
            len: call<"num">("len", j),
            n: call<"num">("num", j),
            trailWords: { spells: T },
            multi: { supplied: "several" },
          },
          ({ len, n, trailWords }) => ({
            marks: {
              stripes: allCells.where((x) =>
                T.some((k) => call<"num">("pos", k, x).gt(0)),
              ),
            },
            wordings: [
              {
                when: n.eq(1),
                look: say`
                  ${stripes("the striped letters")} spell ${trailWords}, the only ${len}-letter
                  word that still fits
                `,
                move: say`${ring("this edge", "these edges")} must be as shown`,
              },
              {
                when: n.eq(2),
                look: say`
                  ${stripes("the striped letters")} spell ${trailWords}, the only ${len}-letter
                  words still fitting
                `,
                move: say`${ring("this edge", "these edges")} must be as shown`,
              },
              {
                look: say`
                  ${stripes("the striped letters")} spell the only ${spelled(n)} ${len}-letter
                  words that still fit
                `,
                move: say`${ring("this edge", "these edges")} must be as shown`,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
