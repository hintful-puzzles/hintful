import { range } from "../../language/builtins.ts";
import { clue, clues, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { marked, numeral, ring, say, stripes, when } from "../../language/say.ts";
import { all, call, from, name, rule, type SetOf, setOf } from "../../language/term.ts";

const w = parameter({ min: 3, max: 8 });
const h = parameter({ min: 1, max: 1 });
const tries = parameter({ min: 1, max: 20 });
const scoreClue = clue({
  at: "board",
  fields: {
    peg: { at: "cell", value: range(1, 26) },
    mark: { at: "cell", value: range(0, 2) },
  },
  probed: {
    does: "guess a row",
    row: "peg",
    limit: "tries",
    called: ["guess", "guesses"],
    places: "mark",
    suggests: {
      only: {
        look: say`
          ${when(
            name<never>("common"),
            say`${name<never>("word")} is the only common word`,
            say`no common word fits, and ${name<never>("word")} is the only word`,
          )} that fits every score
        `,
        move: say`guess it in ${ring("the ringed squares")}`,
      },
      opening: {
        look: say`nothing is scored yet`,
        move: say`guess ${name<never>("word")} in ${ring("the ringed squares")}`,
        effect: say`
          at most ${numeral(name<never>("worst"))} of the ${numeral(name<never>("fitting"))}
          common words will be left
        `,
      },
      best: {
        look: say`
          ${when(
            name<never>("common"),
            say`${numeral(name<never>("fitting"))} common words fit`,
            say`no common word fits, but ${numeral(name<never>("fitting"))} words fit`,
          )} every score, and ${name<never>("word")} is one
        `,
        move: say`guess it in ${ring("the ringed squares")}`,
        effect: say`it may win, or leave at most ${numeral(name<never>("worst"))}`,
      },
      split: {
        look: say`
          ${when(
            name<never>("common"),
            say`${numeral(name<never>("fitting"))} common words fit`,
            say`no common word fits, but ${numeral(name<never>("fitting"))} words fit`,
          )} every score
        `,
        move: say`guess ${name<never>("word")} in ${ring("the ringed squares")}`,
        effect: say`
          it can't win, but at most ${numeral(name<never>("worst"))} will be
          left
        `,
      },
    },
    refused: { listed: "{row} is not in the word list." },
  },
});
const allCells = name<SetOf<"cell">>("cells");
const sName = name<never>("s");

export default game({
  game: "wordguess",
  catalog: {
    name: "Wordguess",
    aliases: [],
    description: "Word-guessing puzzle",
    objective: "Find the hidden word in a few guesses.",
    collection: "own",
    family: "hidden",
    similar: "Wordle®, Lingo",
  },
  help: {
    rules: `Find the hidden word in a few guesses. Each guess must be a word, as
long as the hidden one, and each letter is scored: on a filled square
where the hidden word has it in that place, on a disc where it has it
elsewhere, and in faint ink where it does not.

{{modifiers}}`,
    controls: `Type a word with the keyboard, or with the letter buttons below the
board. Each letter goes into the first empty square of the row you are
filling, and the frame shows where the next one will land; once the row
is full it takes no more. Press **Submit** once the row is full. A row
that isn't a word of the list isn't sent: it gets a red frame, and the
line below the board says why.

The letter buttons show what your guesses have found out about each
letter, marked as on the board: filled when it has been in place, a
disc when it is in the word somewhere, and faint when the word has none.

Tap a square of the row you are filling to choose where the next letter
goes instead, which is how you change one letter. **Clear**, or
Backspace, empties the square you chose, or rubs out the last letter
you typed if you have not chosen one.

### The keyboard

Left and right move the frame along the row. Enter submits the guess.`,
    sections: [
      {
        heading: "How a guess is scored",
        body: `Each letter of a guess gets one of three scores:

- **In place**, on a filled square: the hidden word has this letter
  here.
- **Elsewhere**, on a round disc: the hidden word has this letter,
  but not here.
- **Not there**, in faint ink: the hidden word has no more of this
  letter than the rest of the guess has already been told about.

A letter you guess twice is scored twice, in place first and then
from the left: if the hidden word has it once, only one of your two
scores. You win when a guess is the word, and the line below the
board names the word if you run out of guesses.`,
      },
      {
        heading: "The dictionary",
        body: `**Dictionary** opens a list of every word the hidden word could
have been drawn from, A to Z, with those that no longer fit every
score grayed and marked with a red cross. Search it, or press
**Fits** to see only the words that still could be the answer. Tap
any word, crossed or not,
to write it into the row you are filling, then submit it as if you
had typed it: a word that cannot win is sometimes the guess that
tells you most.`,
      },
      {
        heading: "The words",
        body: `A guess may be any of about 100,000 English words, from Kevin
Atkinson's SCOWL lists. The hidden word is always a common one,
drawn from the words that both SCOWL's commoner lists and Alan
Beale's 12dicts call ordinary: no plurals, no past tenses and
nothing offensive.`,
      },
    ],
    hints: `**Next hint** suggests a word to guess in the ringed squares, reading
only your scored guesses, and tells you how many common words still fit
every score, which are the words the dictionary's **Fits** shows, and the most that
could be left after it.

${hintMarks}

Sometimes the word it suggests cannot be the answer, because a word
that can't win can narrow the field further than any that can; the hint
then says it can't win. The hint is a suggestion rather than a
deduction, and says so by counting rather than arguing. On every
preset, followed from the first guess, the suggestions find every
common word within the six rows.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(scoreClue) }).where(({ k }) =>
            range(0, 2)
              .count((m) => allCells.some((s) => call<"num">("mark", k, s).eq(m)))
              .eq(
                clues(scoreClue).max((j) =>
                  range(0, 2).count((m) =>
                    allCells.some((s) => call<"num">("mark", j, s).eq(m)),
                  ),
                ),
              ),
          ),
        },
        ({ k }) => ({
          marks: { stripes: { guess: setOf(k) } },
          says: say`
            ${stripes(marked("guess"), "a guess")} shows a letter in its place on
            a filled square, a letter that belongs elsewhere on a disc, and any
            other in faint ink
          `,
        }),
      ),
      rule(
        {
          for: from({ k: clues(scoreClue) }).where(({ k }) =>
            allCells.every((s) => call<"num">("mark", k, s).eq(2)),
          ),
        },
        ({ k }) => ({
          marks: { stripes: { guess: setOf(k) } },
          says: say`
            ${stripes(marked("guess"), "the last guess")} has every letter in its
            place, so it is the hidden word
          `,
        }),
      ),
    ],
  },
  produces: "code",
  sizes: { w, h, tries },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 26) } },
  clues: { score: scoreClue },
  rules: { listed: allCells.word((s) => call<"num">("value", s)) },
  variations: {
    hard: {
      add: {
        rules: {
          inPlace: from({ k: clues(scoreClue) })
            .in(() => ({ s: allCells }))
            .where(({ k, s }) => call<"num">("mark", k, s).eq(2))
            .every(({ k, s }) => call<"num">("value", s).eq(call<"num">("peg", k, s))),
          uses: from({ k: clues(scoreClue) })
            .in(() => ({ s: allCells }))
            .where(({ k, s }) => call<"num">("mark", k, s).gt(0))
            .every(({ k, s }) =>
              allCells
                .count((t) => call<"num">("value", t).eq(call<"num">("peg", k, s)))
                .ge(
                  allCells.count((t) =>
                    all(
                      call<"num">("peg", k, t).eq(call<"num">("peg", k, s)),
                      call<"num">("mark", k, t).gt(0),
                    ),
                  ),
                ),
            ),
        },
      },
    },
  },
  breaches: {
    "hard.inPlace": [
      {
        at: sName,
        place: "above",
        says: "hard mode keeps the {peg(k, s)} in place {numeral x(s) + 1}.",
      },
    ],
    "hard.uses": [
      { at: sName, place: "above", says: "hard mode uses the {peg(k, s)} again." },
    ],
  },
  freedom: { kind: "query" },
  play: {
    numbers: { letters: true, keyboard: true },
    dictionary: { of: "score" },
    boards: ["4x1g6", "5x1g6", "6x1g6"],
    default: "5x1g6",
    variants: [{ board: "5x1g6", tier: "Easy", with: ["hard"] }],
    hintMarks: {
      ring: "the squares of the row you are writing: *the ringed squares* the suggested word goes in.",
    },
  },
  settings: {
    w: {
      kind: "number",
      gives: "size",
      letter: "",
      kw: "letters",
      name: "Letters",
      doc: "How many letters the hidden word has, and so every guess.",
      min: 3,
      max: 8,
      default: 5,
      words: "{n} letters",
    },
    tries: {
      kind: "number",
      gives: "size",
      letter: "g",
      kw: "guesses",
      name: "Guesses",
      doc: "How many guesses you have to find the word in.",
      min: 1,
      max: 20,
      default: 6,
      words: "{n} guess{es}",
    },
    hard: {
      kind: "flag",
      gives: "variation",
      letter: "h",
      kw: "hard",
      name: "Hard mode",
      words: "hard",
      rule: "every guess keeps what the scores have shown: a letter scored in place stays in its place, and a letter scored elsewhere is used again.",
    },
  },
  deal: {
    answer: "a letter a square, at random",
    tier: "the one tier",
    sample: { word: "answers" },
  },
  id: [{ held: "bytes" }],
  tiers: ["Easy"],
  techniques: [],
});
