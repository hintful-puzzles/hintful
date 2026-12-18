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
} from "../../../../language/builtins.ts";
import { clue, clues, game, its, parameter } from "../../../../language/game.ts";
import { marked, outline, say, stripes, when } from "../../../../language/say.ts";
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
} from "../../../../language/term.ts";

const w = parameter({ min: 3, max: 6 });
const k = parameter({ min: 2, max: 5 });
const mode = parameter({ min: 0, max: 1 });
const seesClue = clue({
  at: "slot",
  glyph: true,
  value: range(1, k),
  means: sight(its.at).some((c) =>
    all(
      call<"num">("value", c).eq(its.v),
      before(c, sight(its.at)).every((c2) => call<"num">("value", c2).eq(k.plus(1))),
    ),
  ),
});
const ballClue = clue({
  at: "cell",
  value: range(0, 0),
  means: call<"num">("value", its.at).ne(k.plus(1)),
});
const domain = name<SetOf<"num">>("domain");
const trueName = name<"bool">("true");
const allCells = name<SetOf<"cell">>("cells");
const none = name<never>("none");
const units = name<SetOf<"line">>("units");
const valueName = name<never>("value");
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "emptying",
  produces: "latin",
  sizes: { w, k, mode },
  space: { grid: { w, h: w }, slots: true, units: ["rows", "cols"] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, k.plus(1)),
      repeat: { value: k.plus(1), times: w.minus(k) },
    },
  },
  given: ["value"],
  marks: { cand: { sort: "cell", notation: "set of range(1, k + 1)" } },
  shape: [call<"bool">("latin", valueName, lines)],
  clues: { sees: seesClue, ball: ballClue },
  freedom: { kind: "fill" },
  play: {
    numbers: { empty: { ball: "ball" } },
    boards: ["4x4k3S", "5x5k3S", "5x5k4S", "5x5k3B"],
    boardTiers: {
      "4x4k3S": ["Easy", "Easy"],
      "5x5k3S": ["Easy", "Easy"],
      "5x5k4S": ["Easy", "Easy"],
      "5x5k3B": ["Easy", "Easy"],
    },
    hintMarks: {
      ring: "the square the step fills in.",
      strike: "the notes the step crosses out.",
      outline: "the squares the step reasons from.",
      stripes: "the row or column the step is about.",
    },
  },
  deal: {
    answer: "a Latin square, its numbers past k read as the empty square",
    sees: "every clue the answer shows, then each hidden while the board still finishes",
    ball: "every square holding a number",
    given: "every square, then each hidden while the board still finishes",
    tier: "the one tier",
    sample: { latin: true },
    refuse: { by: ["ball", "emptyLine", "emptySquare"], places: k.plus(1) },
    hide: {
      given: { whole: { with: "Sight", shorter: { max: 4 } } },
      sees: null,
      ball: { after: "given" },
    },
  },
  settings: {
    k: {
      kind: "number",
      gives: "size",
      letter: "k",
      kw: "values",
      name: "Values",
      doc: "The numbers each row and column holds.",
      min: 2,
      max: 5,
      default: 3,
      words: "{n} values",
      under: "w",
    },
    mode: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Sight",
          code: "S",
          rule: "A clue beside a line's end says the first letter seen from it.",
          deals: ["sees"],
          letters: true,
        },
        {
          name: "Balls",
          code: "B",
          rule: "A square with a ball holds a number.",
          deals: ["ball"],
          bounds: { tiers: { Normal: { sizes: { k: 2 }, shorter: { min: 5 } } } },
        },
      ],
    },
  },
  id: [
    {
      digits: "sees",
      glyphs: true,
      sides: ["top", "left", "bottom", "right"],
      after: ",",
    },
    { digits: "given", glyphs: true, codes: { O: "ball 0" } },
  ],
  tiers: ["Easy", "Normal"],
  names: {
    dup: "a placed number's row and column",
    regionsFull: "every other number already placed",
    single: "the only number left in a square",
    hiddenSingle: "the only square left for a number",
    near: "what a clue sees first",
    far: "how far in a clue's number sits",
    ball: "a ball's square",
    emptyLine: "a line's last squares that can be empty",
    emptySquare: "a square that can hold no number",
    set: "numbers already accounted for",
  },
  techniques: [
    { use: "latin.placed", tier: "Easy", rung: "dup" },
    rule(
      {
        id: "sees",
        tier: "Easy",
        rung: ["near", "far"],
        for: from({ q: clues(seesClue) })
          .let(({ q }) => ({ L: sight(atOf(q)) }))
          .let(() => ({ H: w.minus(k) }))
          .let(({ L }) => ({
            f: index(
              first(
                L.where((c) =>
                  not(all(known(c), call<"num">("value", c).eq(k.plus(1)))),
                ),
              ),
              L,
            ),
          }))
          .let(({ L, H }) => ({
            reach: H.minus(
              L.count((c) =>
                all(index(c, L).ge(H), known(c), call<"num">("value", c).eq(k.plus(1))),
              ),
            ),
          }))
          .let(({ L }) => ({
            stop: index(
              first(L.where((c) => k.plus(1).notIn(call<SetOf<"num">>("cand", c)))),
              L,
            ),
          })),
      },
      ({ q, L, f, reach, stop }) => ({
        conclude: from({ c: L })
          .let(({ c }) => ({ i: index(c, L) }))
          .every(({ c, i }) =>
            all(
              any(f.lt(0), i.le(f)).implies(
                from({ e: domain })
                  .where(({ e }) => all(e.ne(vOf(q)), e.le(k)))
                  .every(({ e }) => strike(c, e)),
              ),
              any(all(stop.ge(0), i.gt(stop)), i.gt(reach)).implies(strike(c, vOf(q))),
            ),
          ),
        says: told({ q, v: vOf(q) }, ({ v }) => ({
          shown: "value",
          marks: {},
          arms: {
            near: {
              when: f.ge(0),
              look: say`${outline(q, "This clue")} sees ${v} first`,
            },
            far: {
              when: trueName,
              look: say`
                ${outline(q, "This clue")} sees ${v} first, no further in than its
                line's empty squares reach
              `,
            },
          },
        })),
      }),
    ),
    rule(
      {
        id: "ball",
        tier: "Easy",
        for: from({ c: allCells }).where(({ c }) => ballClue.at(c).ne(none)),
      },
      ({ c }) => ({
        conclude: strike(c, k.plus(1)),
        says: told({ at: c }, ({ at }) => ({
          marks: {},
          wordings: [
            {
              when: trueName,
              look: say`${outline(at, "The ball")} means its square holds a number`,
            },
          ],
        })),
      }),
    ),
    rule(
      {
        id: "emptyLine",
        tier: "Easy",
        for: from({ L: units })
          .let(({ L }) => ({
            E: cells(L).where((c) =>
              all(not(known(c)), k.plus(1).in(call<SetOf<"num">>("cand", c))),
            ),
          }))
          .let(({ L }) => ({
            m: w
              .minus(k)
              .minus(
                cells(L).count((c) =>
                  all(known(c), call<"num">("value", c).eq(k.plus(1))),
                ),
              ),
          }))
          .where(({ E, m }) => all(E.size.gt(0), E.size.eq(m))),
      },
      ({ L, E }) => ({
        conclude: E.every((c) => place(c, k.plus(1))),
        says: {
          terms: { L },
          marks: { stripes: cells(L) },
          wordings: [
            {
              look: say`
                ${stripes(say`this ${name<never>("unit")}`)} has only as many squares
                left that can be empty as it has empty squares to place
              `,
            },
          ],
        },
      }),
    ),
    rule(
      {
        id: "emptySquare",
        tier: "Easy",
        for: from({ c: allCells }).where(({ c }) =>
          all(
            not(known(c)),
            call<SetOf<"num">>("cand", c).size.eq(1),
            k.plus(1).in(call<SetOf<"num">>("cand", c)),
          ),
        ),
      },
      ({ c }) => ({
        conclude: place(c, k.plus(1)),
        says: told({ at: c }, ({ at }) => ({
          marks: {},
          wordings: [
            {
              look: say`${outline(at, "This square")} has nothing left but the empty square`,
            },
          ],
        })),
      }),
    ),
    { use: "latin.hiddenSingle", tier: "Easy", rung: "hiddenSingle" },
    { use: "latin.single", tier: "Easy", rung: "single" },
    { use: "latin.set", tier: "Normal", rung: "set" },
  ],
  steps: {
    last: told({ n: "number", axis: "unit", both: "flag" }, ({ n, axis, both }) => ({
      ring: "cell",
      marks: { outline: ["cell"] },
      look: say`
        ${outline(marked("cell"), say`The ${n} just placed`)} fills ${when(both, "its row's and its column's", say`its ${axis}'s`)}
        empty squares
      `,
    })),
  },
});
