import { range } from "../../../../language/builtins.ts";
import { clue, clues, game, parameter } from "../../../../language/game.ts";
import { numeral, ring, say, when } from "../../../../language/say.ts";
import { all, call, from, name, type SetOf } from "../../../../language/term.ts";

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
    refused: { listed: "{row} is not in the word list" },
  },
});
const allCells = name<SetOf<"cell">>("cells");
const sName = name<never>("s");

export default game({
  game: "wording",
  help: {
    rules: "Guess the hidden row of letters.",
    controls: "Type a row and submit it.",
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
        says: "keep the {peg(k, s)} in place {numeral x(s) + 1}",
      },
    ],
    "hard.uses": [{ at: sName, place: "above", says: "use the {peg(k, s)} again" }],
  },
  freedom: { kind: "query" },
  play: {
    numbers: { letters: true, keyboard: true },
    dictionary: { of: "score" },
    boards: ["4x1g6", "5x1g6"],
    hintMarks: { ring: "the letters the step acts on." },
  },
  settings: {
    w: {
      kind: "number",
      gives: "size",
      letter: "",
      kw: "places",
      name: "Places",
      doc: "How many letters the hidden row holds.",
      min: 3,
      max: 8,
      default: 4,
      words: "{n} letters",
    },
    tries: {
      kind: "number",
      gives: "size",
      letter: "g",
      kw: "tries",
      name: "Guesses",
      doc: "How many rows you have to find the answer in.",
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
      rule: "every guess keeps what the scores have shown.",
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
