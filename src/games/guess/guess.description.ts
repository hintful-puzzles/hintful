import { range, strike } from "../../language/builtins.ts";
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
  marked,
  numeral,
  outline,
  plural,
  ring,
  say,
  stripes,
} from "../../language/say.ts";
import {
  all,
  type Cell,
  call,
  from,
  type Num,
  name,
  rule,
  type SetOf,
  setOf,
  type Term,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 10000 });
const h = parameter({ min: 1, max: 1 });
const colors = parameter({ min: 2, max: 10 });
const tries = parameter({ min: 1, max: 10000 });
const allCells = name<SetOf<"cell">>("cells");
const colorsDef = define((k: Term<"clue board">) =>
  from({ s: allCells })
    .where(({ s }) => call<"num">("peg", k, s).gt(0))
    .set(({ s }) => call<"num">("peg", k, s)),
);
const kName = name<never>("k");
const scoreClue: ClueKind<"board"> = clue({
  at: "board",
  fields: {
    peg: { at: "cell", value: range(0, colors) },
    black: { value: range(0, w) },
    total: { value: range(0, w) },
  },
  means: all(
    call<"num">("black", kName).eq(
      allCells.count((s) => call<"num">("value", s).eq(call<"num">("peg", kName, s))),
    ),
    call<"num">("total", kName).eq(
      from({ s: allCells }).common(
        ({ s }) => [call<"num">("peg", kName, s), call<"num">("value", s)] as const,
      ),
    ),
  ),
  probed: {
    does: "guess a row",
    row: "peg",
    limit: "tries",
    called: ["guess", "guesses"],
    blank: "blanks",
    refused: { "no duplicates.distinct": "this game allows no repeated colors" },
    tallies: true,
    suggests: {
      opening: {
        look: say`nothing is scored yet`,
        move: say`guess ${ring("the ringed colors")}`,
        effect: say`
          whatever they score, at most ${numeral(name<never>("worst"))} of the ${numeral(name<never>("fitting"))}
          answers will be left
        `,
      },
      best: {
        look: say`
          ${numeral(name<never>("fitting"))} answers fit every score so far,
          and ${ring("the ringed colors")} are one
        `,
        move: say`guess them`,
        effect: say`at most ${numeral(name<never>("worst"))} will be left`,
      },
      only: {
        look: say`only one answer fits every score so far`,
        move: say`guess ${ring("the ringed colors")}`,
      },
      fits: {
        look: say`only guesses that fit every score so far can win`,
        move: say`guess ${ring("the ringed colors")}`,
      },
    },
  },
});
const pegs = define((k: Term<"clue board">, d: Num) =>
  allCells.count((s) => call<"num">("peg", k, s).eq(d)),
);
const open = define((k: Term<"clue board">, s: Cell) =>
  all(
    call<"num">("peg", k, s).gt(0),
    call<"num">("peg", k, s).in(call<SetOf<"num">>("cand", s)),
  ),
);
const settled = define((d: Num) =>
  allCells.where((s) => call<SetOf<"num">>("cand", s).eq(setOf(d))),
);
const pinned = define((k: Term<"clue board">) =>
  allCells.where((s) =>
    all(
      call<"num">("peg", k, s).gt(0),
      call<SetOf<"num">>("cand", s).eq(setOf(call<"num">("peg", k, s))),
    ),
  ),
);
const domain = name<SetOf<"num">>("domain");
const outlineName = name<never>("outline");

export default game({
  game: "guess",
  catalog: {
    name: "Guess",
    aliases: ["Mastermind", "Bulls and Cows"],
    description: "Combination-guessing puzzle",
    objective: "Guess the hidden combination of colors.",
    collection: "original",
    family: "hidden",
    similar: "Mastermind®",
  },
  help: {
    rules: `Guess the hidden combination of colors before the rows run out.

Each guess you send is scored: a black peg for every color in its
right place, and a white peg for every right color in a wrong place.

{{modifiers}}`,
    controls: `Build a guess by pressing the color buttons. Each color
goes into the first empty square of the row you are filling, and the
frame shows where the next one will land. Press **Submit** when the row
is full: the holes beside it then give its score.

Tap a square of that row to choose where the next color goes, which is
also how to leave a gap in it where blanks are allowed. **Clear** empties
the square you chose, or rubs out the last color you placed. Right-click
a square of the row, or hold a finger on it, to *hold* its color and carry
it into your next guess. Press **L** to number the colors, which helps
when two of them are hard to tell apart.

To rule colors out in the answer row, tap one of its squares: the color
buttons now rule their color out of that square, or put it back, and
**Clear** puts every color back. Tapping the row you are filling returns
to entering pegs.

### The keyboard

Left and right move along the row, and a color's digit, shown on its
button, places it. Backspace or **D** rubs one out and Space holds a peg.
With the row full the cursor rests past its last square, where Enter
submits the guess. Enter on a square switches **Marks** mode on and off,
and in Marks mode the digits rule colors out of the square the cursor is
on.`,
    sections: [
      {
        heading: "The answer row",
        body: `Below the rows is the answer row: one square for each peg of the
hidden combination, each holding a mark for every color that could
still be there. It is where you keep track of what you have worked
out: when you rule a color out of a square, its mark goes. Each color
always sits in the same place in a square, so you can tell at a glance
which one has gone.

**Check & save** checks the answer row against the hidden combination,
as it checks your answers in every other puzzle: a square where you
have ruled out the color that is really there is marked. It never
judges your guesses, since a guess that isn't the answer is how you
learn more.`,
      },
    ],
    hints: `**Hint** first points out anything the scored rows prove that your answer
row does not show yet, and crosses those colors out of their squares, as
marks you could have made yourself.

${hintMarks}

Some things a single row tells you for certain:

- A row that scored **no black pegs** has none of its colors where it
  guessed them.
- A row that scored **nothing at all** has none of its colors anywhere in
  the answer.
- A row where **every peg scored** holds every color the answer uses.

Once some squares are narrowed down, a row can say more. If only two of a
row's pegs can still be in their right places and it scored two black
pegs, those two must be right. And when settled squares already account
for all of a row's black pegs, none of its other pegs can be in place.

When nothing more follows, the hint suggests a guess. It always fits every
score so far, so it could be the answer, and the hint tells you how many
answers are still possible and the most that could be left after it. That
part is a suggestion rather than a deduction, and the hint says so by
counting rather than arguing.`,
    callouts: [
      rule({ for: from({ k: clues(scoreClue) }) }, ({ k }) => ({
        marks: { stripes: { guess: setOf(k) } },
        says: say`
          ${stripes(marked("guess"), "a guess")} scores a black peg for each
          color in its right place, and a white peg for each right color in a
          wrong place
        `,
      })),
      rule(
        {
          for: from({ k: clues(scoreClue) }).where(({ k }) =>
            call<"num">("black", k).eq(w),
          ),
        },
        ({ k }) => ({
          marks: { stripes: { guess: setOf(k) } },
          says: say`
            ${stripes(marked("guess"), "the last guess")} scored a black peg for
            every color, so it is the combination
          `,
        }),
      ),
    ],
  },
  produces: "code",
  sizes: { w, h, colors, tries },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, colors) } },
  marks: { cand: { sort: "cell", notation: "set of range(1, colors)" } },
  define: { pegs, colors: colorsDef, open, settled, pinned },
  clues: { score: scoreClue },
  freedom: { kind: "query" },
  play: {
    erase: "D",
    numbers: {
      zero: true,
      pictures: {
        paint: {
          1: "peg1",
          2: "peg2",
          3: "peg3",
          4: "peg4",
          5: "peg5",
          6: "peg6",
          7: "peg7",
          8: "peg8",
          9: "peg9",
          10: "peg10",
        },
        names: {
          1: "yellow",
          2: "violet",
          3: "teal",
          4: "magenta",
          5: "orange",
          6: "olive",
          7: "pink",
          8: "mint",
          9: "brown",
          10: "gray",
        },
        labeled: true,
      },
    },
    pegs: { exact: "black", total: "total" },
    boards: ["4x1c6g10", "5x1c8g12"],
    boardNames: { "4x1c6g10": "Standard", "5x1c8g12": "Super" },
    variants: [
      { board: "4x1c6g10", tier: "Normal", with: ["blanks"] },
      { board: "4x1c6g10", tier: "Normal", with: ["no duplicates"] },
    ],
    hintMarks: {
      ring: "the color a suggested guess puts in each square of the row you are filling.",
      outline: "what the step leans on: a square whose marks it already knows.",
      stripes: "the scored row the step reads.",
      strike: "the colors the step crosses out.",
    },
  },
  anyOrder: true,
  settings: {
    colors: {
      kind: "number",
      gives: "size",
      letter: "c",
      kw: "colors",
      name: "Colors",
      doc: "How many colors the answer is chosen from.",
      min: 2,
      max: 10,
      default: 6,
      words: "{n} colors",
      least: { "no duplicates": "w" },
    },
    w: {
      kind: "number",
      gives: "size",
      letter: "p",
      kw: "pegs-per-guess",
      name: "Pegs per guess",
      doc: "How many pegs the hidden combination has, and so how many go in each guess.",
      min: 2,
      max: 10000,
      default: 4,
      times: "tries",
      words: "{n}x{tries}",
    },
    tries: {
      kind: "number",
      gives: "size",
      letter: "g",
      kw: "guesses",
      name: "Guesses",
      doc: "How many rows you have to find the answer in.",
      min: 1,
      max: 10000,
      default: 10,
    },
    blanks: {
      kind: "flag",
      gives: "variation",
      letter: "b",
      offLetter: "B",
      kw: "allow-blanks",
      name: "Allow blanks",
      words: "blanks",
      rule: "you may send a guess with some pegs left empty, as long as it has at least one color in it. The answer itself never has a blank.",
    },
    "no duplicates": {
      kind: "flag",
      gives: "variation",
      letter: "M",
      offLetter: "m",
      kw: "no-duplicates",
      name: "No duplicates",
      words: "no duplicates",
      rule: "every peg of the answer is a different color, and so is every peg of a guess.",
    },
  },
  deal: {
    answer: "a color a slot, at random",
    tier: "the one tier",
    sample: { uniform: true },
  },
  id: [{ held: "bytes" }],
  variations: {
    blanks: { add: {} },
    "no duplicates": {
      add: {
        rules: { distinct: allCells.distinct((s) => call<"num">("value", s)) },
        techniques: [
          rule(
            {
              id: "noRepeats",
              tier: "Normal",
              for: from({ s: allCells })
                .where(({ s }) => call<SetOf<"num">>("cand", s).size.eq(1))
                .in(({ s }) => ({ d: call<SetOf<"num">>("cand", s) })),
            },
            ({ s, d }) => ({
              conclude: from({ t: allCells })
                .where(({ t }) => t.ne(s))
                .every(({ t }) => strike(t, d)),
              says: {
                marks: { outline: setOf(s) },
                look: say`${outline("this slot")} can only be one color, and no color repeats`,
                follows: say`no other slot can hold it`,
              },
            }),
          ),
        ],
      },
    },
  },
  tiers: ["Normal"],
  words: { cell: "slot" },
  names: {
    scoredNothing: "a guess that scored nothing",
    noBlack: "a guess with no black pegs",
    everyPegScored: "a guess whose every peg scored",
    blacksForced: "black pegs with nowhere else to go",
    blacksAccounted: "black pegs already accounted for",
    totalAccounted: "a score already accounted for",
    noRepeats: "a color used once",
  },
  techniques: [
    rule(
      {
        id: "scoredNothing",
        tier: "Normal",
        for: from({ k: clues(scoreClue) }).where(({ k }) =>
          call<"num">("total", k).eq(0),
        ),
      },
      ({ k }) => ({
        conclude: from({ d: colorsDef(k) })
          .in(() => ({ s: allCells }))
          .every(({ d, s }) => strike(s, d)),
        says: {
          marks: { stripes: setOf(k) },
          look: say`${stripes("this guess")} scored nothing`,
          follows: say`none of its colors can be in the answer`,
        },
      }),
    ),
    rule(
      {
        id: "noBlack",
        tier: "Normal",
        for: from({ k: clues(scoreClue) }).where(({ k }) =>
          call<"num">("black", k).eq(0),
        ),
      },
      ({ k }) => ({
        conclude: from({ s: allCells })
          .where(({ s }) => call<"num">("peg", k, s).gt(0))
          .every(({ s }) => strike(s, call<"num">("peg", k, s))),
        says: {
          marks: { stripes: setOf(k) },
          look: say`${stripes("this guess")} scored no black pegs`,
          follows: say`none of its colors can be where it was guessed`,
        },
      }),
    ),
    rule(
      {
        id: "everyPegScored",
        tier: "Normal",
        for: from({ k: clues(scoreClue) }).where(({ k }) =>
          call<"num">("total", k).eq(allCells.size),
        ),
      },
      ({ k }) => ({
        conclude: from({ d: domain.minus(colorsDef(k)) })
          .in(() => ({ s: allCells }))
          .every(({ d, s }) => strike(s, d)),
        says: {
          marks: { stripes: setOf(k) },
          look: say`every peg of ${stripes("this guess")} scored`,
          follows: say`the answer can only use its colors`,
        },
      }),
    ),
    rule(
      {
        id: "blacksForced",
        tier: "Normal",
        for: from({ k: clues(scoreClue) }).where(({ k }) =>
          all(
            call<"num">("black", k).gt(0),
            allCells.count((s) => open(k, s)).eq(call<"num">("black", k)),
          ),
        ),
      },
      ({ k }) => ({
        conclude: from({ s: allCells })
          .where(({ s }) => open(k, s))
          .in(() => ({ d: domain }))
          .where(({ s, d }) => d.ne(call<"num">("peg", k, s)))
          .every(({ s, d }) => strike(s, d)),
        says: told({ black: call<"num">("black", k) }, ({ black }) => ({
          marks: { stripes: setOf(k), outline: allCells.where((s) => open(k, s)) },
          look: say`
            ${stripes("this guess")}'s ${plural(black, "1 black", say`${numeral(black)} blacks`)}
            can only be in ${outline("this slot", "these slots")}
          `,
          follows: plural(black, "that peg is right", "those pegs are right"),
        })),
      }),
    ),
    rule(
      {
        id: "blacksAccounted",
        tier: "Normal",
        for: from({ k: clues(scoreClue) })
          .let(({ k }) => ({ P: pinned(k) }))
          .where(({ k, P }) => all(P.size.gt(0), P.size.eq(call<"num">("black", k)))),
      },
      ({ k, P }) => ({
        conclude: from({ s: allCells })
          .where(({ s }) => all(s.notIn(P), open(k, s)))
          .every(({ s }) => strike(s, call<"num">("peg", k, s))),
        says: told({ black: call<"num">("black", k) }, ({ black }) => ({
          marks: { stripes: setOf(k), outline: P },
          follows: say`its other pegs are misplaced`,
          wordings: [
            {
              when: black.eq(1),
              look: say`
                ${outline("this slot", "these slots")} accounts for ${stripes("this guess")}'s
                black peg
              `,
            },
            {
              look: say`
                ${outline("this slot", "these slots")} account for ${stripes("this guess")}'s
                ${numeral(black)} blacks
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "totalAccounted",
        tier: "Normal",
        for: from({ k: clues(scoreClue) })
          .let(({ k }) => ({
            e: colorsDef(k).sum((d) =>
              setOf(pegs(k, d), settled(d).size).min((n) => n),
            ),
          }))
          .where(({ k, e }) => all(e.gt(0), e.eq(call<"num">("total", k)))),
      },
      ({ k }) => ({
        conclude: from({ d: colorsDef(k) })
          .where(({ d }) => pegs(k, d).gt(settled(d).size))
          .in(() => ({ s: allCells }))
          .where(({ d, s }) => s.notIn(settled(d)))
          .every(({ d, s }) => strike(s, d)),
        says: told({ total: call<"num">("total", k) }, ({ total }) => ({
          marks: {
            stripes: setOf(k),
            outline: allCells.where((s) =>
              colorsDef(k).some((d) => call<SetOf<"num">>("cand", s).eq(setOf(d))),
            ),
          },
          wordings: [
            {
              when: outlineName.size.eq(1),
              look: say`
                ${outline("this slot")} accounts for ${plural(total, "the 1 peg", say`all ${numeral(total)} pegs`)}
                ${stripes("this guess")} scored
              `,
            },
            {
              look: say`
                ${outline("these slots")} account for ${plural(total, "the 1 peg", say`all ${numeral(total)} pegs`)}
                ${stripes("this guess")} scored
              `,
            },
          ],
        })),
      }),
    ),
  ],
});
