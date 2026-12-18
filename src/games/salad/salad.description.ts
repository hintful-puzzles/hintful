import {
  at as atOf,
  before,
  cells,
  first,
  index,
  known,
  place,
  range,
  sight,
  strike,
  v as vOf,
} from "../../language/builtins.ts";
import { clue, clues, game, its, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  marked,
  noun,
  numeral,
  outline,
  ring,
  say,
  stripes,
  when,
} from "../../language/say.ts";
import {
  all,
  any,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 3, max: 10 });
const nSize = parameter({ min: 2, max: 9 });
const mode = parameter({ min: 0, max: 1 });
const borderClue = clue({
  at: "slot",
  glyph: true,
  value: range(1, nSize),
  means: sight(its.at).some((c) =>
    all(
      call<"num">("value", c).eq(its.v),
      before(c, sight(its.at)).every((c2) =>
        call<"num">("value", c2).eq(nSize.plus(1)),
      ),
    ),
  ),
});
const ballClue = clue({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).ne(nSize.plus(1)),
});
const domain = name<SetOf<"num">>("domain");
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");
const units = name<SetOf<"line">>("units");
const rows = name<SetOf<"line">>("rows");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "salad",
  catalog: {
    name: "Salad",
    description: "Pseudo-Latin square puzzle",
    objective: "Place each character once per row and column, leaving some empty.",
    collection: "unreleased",
    family: "latin",
    similar: "ABC End View, Nanbaboru (ナンバーボール), Number Ball",
  },
  help: {
    rules: `Put characters from A (or 1) up to a given maximum in some of the squares, so each character appears exactly once in each row and column.

The rules vary depending on the game mode, and the Type menu has a section for each:

{{rulesets}}`,
    controls: `Left-click to select a square, then type a letter or number on your keyboard to enter it. Press Backspace or Space to clear a square.

Press 'X' to mark a square as empty. A letter and its number are the same key to the game, whichever the board shows: A is 1, B is 2, and so on.

Right-click a square, then type a letter or number to add a pencil mark. Pencil marks can be used for any purpose. The letter 'X' can also be used to indicate a square that might be empty, and 'O' to draw a ball, a note that the square is not empty: it crosses out the square's 'X' mark. {{sticky-pencil}}

You can also use the arrow keys to move the selected square around. Press Enter to toggle between entering letters/numbers and entering pencil marks.

{{mark-all}} Once every empty square has marks, the press crosses out of each what is already placed in its row and column.`,
    origins:
      "{{choice:ruleset:0}} is the puzzle called ABC End View, whose designer is unknown. {{choice:ruleset:1}} is the puzzle called Number Ball, invented by Inaba Naoki; the original puzzles are available here: http://www.janko.at/Raetsel/Nanbaboru/index.htm",
    hints: `**Hint** explains the next step rather than simply making it. When a step needs pencil marks, it starts by filling in every candidate, 'X' included, in each empty square that has none yet (the same as pressing **Fill marks**), then works from your own marks, so it carries on from wherever you are. If a letter or 'X' you've entered is wrong, or a square's pencil marks have crossed out its answer, it asks you to fix the highlighted mistakes first.

${hintMarks}

The hint speaks of *squares*, and a clue *sees* the first letter along its line. The pencil-mark 'X', the note that a square might be empty, is crossed out like any other pencil mark: a square left with only that mark must be empty. Each row and column has a fixed number of empty squares, so counting them is half the game: once a line has room for only as many empty squares as it still needs, they must all be empty. In {{choice:ruleset:1}}, where every symbol is a number, the hint says "number" wherever this says "letter".

{{wing}}`,
    callouts: [
      rule({ for: from({ L: rows }) }, ({ L }) => ({
        marks: {
          outline: {
            empty: cells(L).where((c) => call<"num">("value", c).eq(nSize.plus(1))),
          },
          stripes: { row: cells(L) },
        },
        says: say`
          ${stripes(marked("row"), "a row")} holds each character once and
          leaves ${outline(marked("empty"), "its other squares")} empty, as a
          column does
        `,
      })),
    ],
  },
  produces: "latin",
  sizes: { w, n: nSize, mode },
  space: { grid: { w, h: w }, slots: true, units: ["rows", "cols"] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, nSize.plus(1)),
      repeat: { value: nSize.plus(1), times: w.minus(nSize) },
    },
  },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, n + 1)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  clues: { border: borderClue, ball: ballClue },
  freedom: { kind: "fill" },
  play: {
    numbers: { empty: { ball: "ball" } },
    boards: [
      "4x4n3L",
      "5x5n3L",
      "5x5n4L",
      "6x6n4L",
      "7x7n4L",
      "8x8n5L",
      "5x5n3B",
      "5x5n4B",
      "6x6n3B",
      "6x6n4B",
      "7x7n4B",
      "8x8n5B",
    ],
    default: "4x4n3L",
    boardTiers: {
      "4x4n3L": ["Easy", "Easy"],
      "7x7n4L": ["Easy", "Easy"],
      "8x8n5L": ["Easy", "Easy"],
      "5x5n3B": ["Easy", "Easy"],
      "5x5n4B": ["Normal", "Normal"],
      "6x6n3B": ["Easy", "Easy"],
      "6x6n4B": ["Easy", "Easy"],
      "7x7n4B": ["Easy", "Easy"],
      "8x8n5B": ["Easy", "Easy"],
    },
    hintMarks: {
      ring: "the square the step fills in.",
      strike: "the pencil marks the step crosses out.",
      outline: "what the step reasons from.",
      stripes: "the row or column the sentence names.",
    },
  },
  deal: {
    answer: "a Latin square of o symbols, those past n read as empty",
    border:
      "every clue the answer shows, then each hidden while the board still finishes",
    ball: "every square's ball, then each weakened, then hidden",
    given: "every square, then each hidden while the board still finishes",
    tier: "one of the tiers",
    sample: { latin: true },
    refuse: { by: ["ball", "emptyLine", "emptySquare"], places: nSize.plus(1) },
    hide: {
      given: { whole: { with: "Letters", shorter: { max: 7 } } },
      border: null,
      ball: { after: "given" },
    },
  },
  settings: {
    n: {
      kind: "number",
      gives: "size",
      letter: "n",
      kw: "symbols",
      name: "Symbols",
      doc: "The amount of different symbols that appear in each row.",
      min: 2,
      max: 9,
      default: 3,
      words: "{n} symbols",
      under: "w",
    },
    mode: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Letters",
          code: "L",
          rule: "The letters on the edge show which letter appears first when 'looking' into the grid.",
          deals: ["border"],
          letters: true,
          bounds: { tiers: { Normal: { sizes: { n: 2 }, shorter: { min: 8 } } } },
        },
        {
          name: "Numbers",
          code: "B",
          rule: "Squares with a ball must contain a number. Squares with a cross must remain empty.",
          deals: ["ball"],
          bounds: { tiers: { Normal: { sizes: { n: 2 }, shorter: { min: 5 } } } },
        },
      ],
    },
  },
  id: [
    {
      digits: "border",
      glyphs: true,
      sides: ["top", "left", "bottom", "right"],
      after: ",",
    },
    { digits: "given", glyphs: true, codes: { O: "ball 0" } },
  ],
  tierLetters: "ex",
  tiers: ["Easy", "Normal"],
  names: {
    dup: "a placed symbol's row and column",
    single: "the only symbol left in a square",
    regionsFull: "every other symbol already placed",
    hiddenSingle: "the only square left for a symbol",
    set: "symbols already accounted for",
    wing: "a wing",
    borderNear: "the letter a clue sees first",
    borderFar: "how far in a clue's letter sits",
    ball: "a ball's square",
    emptyLine: "a line's last squares that can be empty",
    emptySquare: "a square that can hold no symbol",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    rule(
      {
        id: "borderNear",
        tier: "Easy",
        rung: "borderNear",
        for: from({ k: clues(borderClue) })
          .let(({ k }) => ({ L: sight(atOf(k)) }))
          .let(({ L }) => ({
            f: index(
              first(
                L.where((c) =>
                  not(all(known(c), call<"num">("value", c).eq(nSize.plus(1)))),
                ),
              ),
              L,
            ),
          }))
          .where(({ f }) => f.ge(0)),
      },
      ({ k, L, f }) => ({
        conclude: from({ c: L })
          .where(({ c }) => index(c, L).le(f))
          .every(({ c }) =>
            from({ e: domain })
              .where(({ e }) => all(e.ne(vOf(k)), e.le(nSize)))
              .every(({ e }) => strike(c, e)),
          ),
        says: told({ k, v: vOf(k), f }, ({ v }) => ({
          marks: { outline: L.where((c) => index(c, L).lt(f)) },
          wordings: [
            {
              when: f.eq(0),
              look: say`
                ${outline(k, "This clue")} sees ${v} first, and the ${noun} nearest
                it can only be ${v} or empty
              `,
            },
            {
              look: say`
                ${outline(k, "This clue")} sees ${v} first past ${outline(
                  say`the outlined empty ${noun}`,
                  say`the ${numeral(f)} outlined empty ${name<never>("nouns")}`,
                )}, and the next ${noun} can only be ${v} or empty
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "borderFar",
        tier: "Easy",
        rung: "borderFar",
        for: from({ k: clues(borderClue) })
          .let(({ k }) => ({ L: sight(atOf(k)) }))
          .let(() => ({ H: w.minus(nSize) }))
          .let(({ L, H }) => ({
            reach: H.minus(
              L.count((c) =>
                all(
                  index(c, L).ge(H),
                  known(c),
                  call<"num">("value", c).eq(nSize.plus(1)),
                ),
              ),
            ),
          }))
          .let(({ L }) => ({
            stop: index(
              first(L.where((c) => nSize.plus(1).notIn(call<SetOf<"num">>("cand", c)))),
              L,
            ),
          })),
      },
      ({ k, L, reach, stop }) => ({
        conclude: from({ c: L })
          .where(({ c }) =>
            any(all(stop.ge(0), index(c, L).gt(stop)), index(c, L).gt(reach)),
          )
          .every(({ c }) => strike(c, vOf(k))),
        says: told({ k, v: vOf(k), reach, stop }, ({ v }) => ({
          shown: "value",
          marks: {
            outline: L.where((c) =>
              all(stop.ge(0), stop.lt(reach), index(c, L).eq(stop)),
            ),
          },
          wordings: [
            {
              when: all(stop.ge(0), stop.lt(reach)),
              look: say`
                ${outline(k, "This clue")} sees ${v} first, and cannot see past ${outline(say`the outlined ${noun}`)},
                which holds a ${name<never>("valueNoun")}
              `,
            },
            {
              when: reach.eq(0),
              look: say`
                ${outline(k, "This clue")} sees ${v} first, with no empty ${noun}
                left to come before it
              `,
            },
            {
              when: reach.eq(1),
              look: say`
                ${outline(k, "This clue")} sees ${v} first, after at most one empty ${noun}
              `,
            },
            {
              look: say`
                ${outline(k, "This clue")} sees ${v} first, after at most ${numeral(reach)}
                empty ${name<never>("nouns")}
              `,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "ball",
        tier: "Easy",
        rung: "ball",
        for: from({ c: allCells }).where(({ c }) => ballClue.at(c).ne(none)),
      },
      ({ c }) => ({
        conclude: strike(c, nSize.plus(1)),
        says: told({ at: c }, ({ at }) => ({
          marks: {},
          look: say`
            ${outline(at, "The outlined ball")} means its square holds a ${name<never>("valueNoun")}
          `,
        })),
      }),
    ),
    rule(
      {
        id: "emptyLine",
        tier: "Easy",
        rung: "emptyLine",
        for: from({ L: units })
          .let(({ L }) => ({
            E: cells(L).where((c) =>
              all(not(known(c)), nSize.plus(1).in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .let(({ L }) => ({
            k: w
              .minus(nSize)
              .minus(
                cells(L).count((c) =>
                  all(known(c), call<"num">("value", c).eq(nSize.plus(1))),
                ),
              ),
          }))
          .where(({ E, k }) => all(E.size.gt(0), E.size.eq(k))),
      },
      ({ L, E, k }) => ({
        conclude: E.every((c) => place(c, nSize.plus(1))),
        says: told(
          {
            L,
            k,
            s: nSize,
            full: cells(L)
              .count((c) => all(known(c), call<"num">("value", c).le(nSize)))
              .eq(nSize),
          },
          ({ s, full }) => ({
            shown: "legs",
            marks: { stripes: cells(L) },
            again: stripes(say`the same ${name<never>("unit")}`),
            later: say`${ring()} must be empty too`,
            move: say`${ring()} must be empty`,
            wordings: [
              {
                when: full,
                look: say`
                  All ${numeral(s)} ${name<never>("valueNoun")}s of ${stripes(say`this ${name<never>("unit")}`)}
                  are already placed
                `,
              },
              {
                when: k.eq(1),
                look: say`
                  ${stripes(say`this ${name<never>("unit")}`)} still needs one empty ${noun},
                  and no other ${noun} of it can be empty
                `,
              },
              {
                look: say`
                  ${stripes(say`this ${name<never>("unit")}`)} still needs ${numeral(k)}
                  empty ${name<never>("nouns")}, and only ${numeral(k)} of its ${name<never>("nouns")}
                  can be empty
                `,
              },
            ],
          }),
        ),
      }),
    ),
    rule(
      {
        id: "emptySquare",
        tier: "Easy",
        rung: "emptySquare",
        for: from({ c: allCells }).where(({ c }) =>
          all(
            not(known(c)),
            call<SetOf<"num">>("cand", c).size.eq(1),
            nSize.plus(1).in(call<SetOf<"num">>("cand", c)),
          ),
        ),
      },
      ({ c }) => ({
        conclude: place(c, nSize.plus(1)),
        says: {
          terms: { at: c },
          marks: {},
          look: say`Every ${name<never>("valueNoun")} is ruled out of ${ring()}`,
          move: say`it must be empty`,
        },
      }),
    ),
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Normal", rung: "set" },
    { use: "latin.fish", tier: "Normal", rung: "set" },
    { use: "latin.wing", tier: "Normal", rung: "wing" },
  ],
  steps: {
    last: told({ n: "number", axis: "unit", both: "flag" }, ({ n, axis, both }) => ({
      ring: "cell",
      marks: { outline: ["cell"] },
      look: say`
        ${outline(marked("cell"), say`The ${n} just placed`)} is the last
        empty ${noun} ${when(both, "of its row and its column", say`of its ${axis}`)}
      `,
    })),
  },
});
