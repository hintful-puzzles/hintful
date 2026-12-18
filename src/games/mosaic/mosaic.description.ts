import { at, known, range, v, within, x, y } from "../../language/builtins.ts";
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
  marked,
  outline,
  plural,
  say,
  stripes,
  type Words,
  when,
} from "../../language/say.ts";
import {
  all,
  any,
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

const w = parameter({ min: 3, max: 3333 });
const h = parameter({ min: 3, max: 3333 });
const block = define((c: Cell) => within(c, 1));
const countClue: ClueKind<"cell"> = clueOf({
  at: "cell",
  value: range(0, 9),
  means: block(its.at)
    .count((d) => call<"num">("value", d).eq(1))
    .eq(its.v),
});
const needDef = define(
  (c: Cell): Term<"num"> =>
    countClue.at(c).minus(block(c).count((d) => call<"num">("value", d).eq(1))),
);
const open = define((S: Term<SetOf<"cell">>) => S.where((d) => not(known(d))));
const blockOpen = define((c: Cell) => block(c).some((d) => not(known(d))));
const clueGroup = () => from({ k: clues(countClue) }).let(({ k }) => ({ c: at(k) }));
const none = name<never>("none");

export default game({
  game: "mosaic",
  help: {
    rules: `Decide every square: it is either shaded or clear.
Each number indicates how many shaded squares are in the 3×3 square
surrounding the number – *including* the clue square
itself.`,
    controls: `${controls}

Clicking a decided square again moves it on round shaded, clear and
empty, and a right-click goes round the other way.`,
    sections: [
      {
        heading: "What the squares show",
        body: `A square you have made clear takes a color of its own, which tells it from a
square you have not decided yet. It carries a faint cross too, unless it
has a number, which then has the square to itself. A number is drawn on top
of whatever its square holds, and fades once its 3×3 square is fully
decided and agrees with it.`,
      },
    ],
    hints: `**Hint** explains the next step rather than simply making it. It
reasons only from the numbers and the squares you have already made
shaded or clear, so it carries on from wherever you are, as long as
none of them is wrong; if one is, it asks you to fix the highlighted
mistakes first. A number's *squares*, in its words, are its block: the
number's own square and the eight around it, fewer at the edge of the
grid.

${hintMarks}

Most steps come from one number alone:

* **A number that has all its shaded squares** makes the rest of its
  block clear.
* **A number with only as many squares left that are not clear as it
  needs** makes all of those shaded.

Where no number settles a square alone, the hint compares two numbers
whose blocks overlap. Both count the squares the blocks share, so the two
differ only by the squares one of them counts and the other does not:

* **A number that needs more shaded squares than another, by as many
  as it has empty squares outside the other's block**, makes all of
  those shaded. A 6 beside a 3, with three of its empty squares
  outside the 3's block, is the plainest case. The squares the two
  share then hold all the other number needs, so its own empty squares
  outside the first's block are clear, in the same step.
* **Two numbers that need the same number of shaded squares, where
  every empty square of the first is in the second's block too**, make
  the second's other squares clear: the second gets all it needs from
  the squares they share.

Where the two are the same number, the hint names each by where it
sits: the upper 7 and the lower 7, or the left 7 and the right 7.

An Easy puzzle as the game deals it is finished one number at a time,
and never needs a comparison. A Normal one needs comparisons, and they
finish it. On an Unreasonable board there comes a point where comparing
numbers settles no square either, and the hint says that nothing further
follows by deduction instead of choosing for you. Save your position and try a square beside a number with few
squares left. The hint carries on from whatever you mark.`,
    callouts: [
      rule(
        {
          for: from({ k: clues(countClue) })
            .let(({ k }) => ({ c: at(k) }))
            .where(({ k }) => v(k).eq(clues(countClue).max((j) => v(j)))),
        },
        ({ c }) => ({
          marks: { outline: { number: setOf(c) }, stripes: { block: block(c) } },
          says: say`
            ${outline(marked("number"), "a number")} counts the shaded squares in
            ${stripes(marked("block"), "the 3×3 square around it")}, its own
            square included
          `,
        }),
      ),
    ],
  },
  catalog: {
    name: "Mosaic",
    aliases: ["Fill-a-Pix"],
    description: "Grid-filling puzzle",
    objective:
      "Fill in the grid given clues about the number of nearby shaded squares.",
    collection: "original",
    family: "shading",
    similar: "ArtMosaico, Cuenta y Sombera, Komsu Karala, Majipiku, Voisimage, etc.",
  },
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { block, need: needDef, open, blockOpen },
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "make it clear", key: "X", glyph: " x ", paint: "clear" },
    },
    primary: 1,
    secondary: 2,
    click: "cycle",
    boards: ["3x3", "5x5", "8x10", "12x15", "20x25", "50x50"],
    default: "8x10",
    boardTiers: {
      "3x3": ["Easy", "Easy"],
      "5x5": ["Easy", "Easy"],
      "50x50": ["Easy", "Easy"],
    },
    hintMarks: {
      ring: "the squares the step decides; the sentence says whether they must be shaded or clear.",
      outline:
        "the block of each number the step reasons from: the number's own square and the eight around it. The number itself is circled.",
    },
  },
  deal: {
    answer: "each square shaded at even odds",
    count:
      "every square's number, then those the deduction never read hidden, then each other hidden in a random order while the board still finishes at the tier, a tier at a time from Easy",
    tier: "one of the tiers, the board finished at it and not at the tier below; an Unreasonable board is an Easy one with numbers hidden while a search still proves it has one answer",
    sample: { scatter: { value: 1, share: 0.5, each: true }, rest: 2 },
    hide: "count",
    thorough: "aggressive",
  },
  settings: {
    aggressive: {
      kind: "flag",
      letter: "h",
      written: "off",
      onBelow: 50,
      kw: "aggressive-generation",
      name: "Aggressive generation",
      doc: "Every puzzle hides the numbers the game never used while solving it. When on, the game also tries taking away each number that remains, and keeps it away whenever the puzzle still has its one solution at its difficulty without it, so fewer numbers are shown, which usually makes the puzzle harder; when off, it tries only a few. On, a large puzzle takes much longer to find.",
      words: { on: "slower generation", off: "faster generation" },
    },
  },
  id: [{ digits: "count" }],
  tiers: ["Easy", "Normal", "Unreasonable"],
  names: {
    alone: "one number's count on its own",
    compared: "two overlapping numbers compared",
  },
  techniques: [
    count.both({
      as: "alone",
      tier: "Easy",
      group: clueGroup(),
      with: ({ k, c }) => ({
        set: block(c),
        need: needDef(c),
        rest: 2,
        fill: 1,
        zero: v(k).eq(0),
        mark: (words: Words) => outline(marked("clue"), words),
        marks: { reads: block(c) },
        unit: say`this ${name<never>("value")}`,
        has: say`
          its ${name<never>("value")} ${name<never>("shaded")} ${plural(name<never>("value"), "square", "squares")}
        `,
        items: say`
          ${name<never>("shaded")} ${plural(name<never>("n"), "square", "squares")}
        `,
        restWord: say`must be ${name<never>("unshaded")}`,
        fillWord: say`must be ${name<never>("shaded")}`,
      }),
      says: ({ k, c, n }) => ({ terms: { clue: c, value: v(k), placed: n.lt(v(k)) } }),
    }),
    count.compare({
      as: "compared",
      tier: "Normal",
      group: from({ k: clues(countClue) })
        .let(({ k }) => ({ c: at(k) }))
        .where(({ c }) => blockOpen(c))
        .in(({ c }) => ({ b: within(c, 2) }))
        .where(({ c, b }) => all(b.ne(c), countClue.at(b).ne(none), blockOpen(b))),
      with: ({ c, b }) => ({
        rest: 2,
        fill: 1,
        restWord: say`must be ${name<never>("unshaded")}`,
        fillWord: say`must be ${name<never>("shaded")}`,
        openA: open(block(c)),
        openB: open(block(b)),
        least: needDef(c),
        most: needDef(b),
        outsideA: say`
          outside the ${when(
            name<never>("same"),
            say`
              ${when(
                name<never>("vertical"),
                when(name<never>("first"), "upper", "lower"),
                when(name<never>("first"), "left", "right"),
              )} ${name<never>("value")}
            `,
            say`${name<never>("value")}`,
          )}'s block
        `,
        outsideB: say`
          outside the ${when(
            name<never>("same"),
            say`
              ${when(
                name<never>("vertical"),
                when(name<never>("first"), "lower", "upper"),
                when(name<never>("first"), "right", "left"),
              )} ${name<never>("value")}
            `,
            say`${name<never>("otherValue")}`,
          )}'s block
        `,
      }),
      says: ({ k, c, b, by }) =>
        told(
          {
            clue: c,
            other: b,
            value: v(k),
            otherValue: countClue.at(b),
            need: needDef(c),
            pair: setOf(c, b),
            same: v(k).eq(countClue.at(b)),
            vertical: y(c).ne(y(b)),
            first: any(y(c).lt(y(b)), all(y(c).eq(y(b)), x(c).lt(x(b)))),
          },
          ({ clue, other, value, otherValue, need, pair, same, vertical, first }) => ({
            marks: { reads: block(c).plus(block(b)) },
            arms: {
              more: {
                wordings: [
                  {
                    when: same,
                    look: say`
                      ${outline(
                        clue,
                        say`
                          the ${when(
                            vertical,
                            when(first, "upper", "lower"),
                            when(first, "left", "right"),
                          )} ${value}
                        `,
                      )} needs ${by} more ${name<never>("shaded")} ${plural(by, "square", "squares")}
                      than ${outline(
                        other,
                        say`
                          the ${when(
                            vertical,
                            when(first, "lower", "upper"),
                            when(first, "right", "left"),
                          )} ${value}
                        `,
                      )}
                    `,
                  },
                  {
                    look: say`
                      ${outline(clue, say`this ${value}`)} needs ${by} more ${name<never>("shaded")}
                      ${plural(by, "square", "squares")} than ${outline(other, say`this ${otherValue}`)}
                    `,
                  },
                ],
              },
              same: {
                wordings: [
                  {
                    when: same,
                    look: say`
                      ${outline(pair, say`Both ${value}s`)} need ${need} ${name<never>("shaded")}
                      ${plural(need, "square", "squares")}, and the ${when(
                        vertical,
                        when(first, "upper", "lower"),
                        when(first, "left", "right"),
                      )} ${value}'s all lie in the ${when(
                        vertical,
                        when(first, "lower", "upper"),
                        when(first, "right", "left"),
                      )} ${value}'s block
                    `,
                  },
                  {
                    look: say`
                      ${outline(clue, say`this ${value}`)} and ${outline(other, say`this ${otherValue}`)}
                      both need ${need} ${name<never>("shaded")} ${plural(need, "square", "squares")},
                      and the ${value}'s all lie in the ${otherValue}'s block
                    `,
                  },
                ],
              },
            },
          }),
        ),
    }),
  ],
});
