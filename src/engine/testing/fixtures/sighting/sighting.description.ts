import {
  first,
  known,
  place,
  range,
  sight,
  strike,
} from "../../../../language/builtins.ts";
import {
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { one } from "../../../../language/kinds.ts";
import { plural, ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  any,
  call,
  from,
  type Num,
  name,
  num,
  rule,
  type SetOf,
  told,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 6 });
const h = parameter({ min: 2, max: 6 });
const mirrorClue = clue({
  at: "cell",
  value: range(1, 2),
  means: call<"num">("value", its.at).eq(its.v.plus(2)),
});
const allCells = name<SetOf<"cell">>("cells");
const seesClue = clue({
  at: "slot",
  value: range(0, num(2).times(allCells.size)),
  means: sight(its.at, mirrorClue)
    .count((x) => call<"num">("value", x).eq(2))
    .eq(its.v),
});
const kName = name<never>("k");
const totalClue = clue({
  at: "board",
  fields: { item: { value: range(1, 2) }, many: { value: range(0, allCells.size) } },
  means: allCells
    .count((c) => call<"num">("value", c).eq(call<"num">("item", kName)))
    .eq(call<"num">("many", kName)),
});
const holds = define((d: Num) =>
  from({ k: clues(totalClue) })
    .where(({ k }) => call<"num">("item", k).eq(d))
    .sum(({ k }) => call<"num">("many", k)),
);
const slots = name<SetOf<"slot">>("slots");
const longest = define(slots.max((s) => sight(s, mirrorClue).size));
const trueName = name<"bool">("true");
const cName = name<never>("c");
const nName = name<never>("n");

export default game({
  game: "sighting",
  produces: "numbers",
  sizes: { w, h },
  space: { grid: { w, h }, slots: true, units: [] },
  answer: {
    value: {
      sort: "cell",
      domain: range(1, 4).where((d) =>
        any(
          all(mirrorClue.at(cName).lt(0), d.lt(3)),
          d.eq(mirrorClue.at(cName).plus(2)),
        ),
      ),
    },
  },
  given: ["value"],
  define: { holds, longest },
  marks: { cand: { sort: "cell", notation: "set of range(1, 4)" } },
  clues: { mirror: mirrorClue, sees: seesClue, total: totalClue },
  freedom: { kind: "fill" },
  play: {
    numbers: {
      letters: "GZ",
      pictures: {
        paint: { 1: "ghost", 2: "zombie" },
        names: { 1: "ghost", 2: "zombie" },
        pref: { kw: "monsters", name: "Monster representation" },
      },
    },
    given: { 3: { glyph: " \\ ", paint: "fall" }, 4: { glyph: " / ", paint: "rise" } },
    counts: { total: "item" },
    boards: ["4x4"],
    boardTiers: { "4x4": ["Easy", "Easy"] },
    bounds: { tiers: { Normal: { none: ["4x4"] } } },
    hintMarks: {
      ring: "the square the step decides.",
      strike: "the notes the step crosses out.",
      stripes: "the sightline the step is about.",
    },
  },
  deal: {
    mirror: "a square in five at random, either way, until a sightline is short",
    answer:
      "sightlines whose numbers single out their monsters, shortest first, then a random monster on a random empty square and every square the ladder decides from them",
    given: "every square's monster, then each hidden while the board still finishes",
    sees: "every number",
    total: "every count, as many zombies as ghosts or more",
    tier: "one of the tiers",
    sample: {
      first: {
        value: [3, 4],
        chance: 0.2,
        within: { min: 0.1, max: 0.5 },
        keep: longest.le(w.plus(1)),
      },
      sightlines: { through: "mirror", ends: "sees", open: nName.over(3) },
      build: true,
    },
    keep: all(holds(2).ge(holds(1)), holds(1).gt(0)),
    hide: "given",
    never: { given: [3, 4] },
  },
  id: [
    { numbers: "total" },
    {
      codes: { L: "mirror 1", R: "mirror 2", G: "given 1", Z: "given 2" },
      before: ",",
      always: true,
    },
    {
      numbers: "sees",
      before: ",",
      sides: ["top", "right", "bottom backwards", "left backwards"],
    },
  ],
  tiers: ["Easy", "Normal"],
  names: {
    none: "a sightline passing no zombie",
    single: "the only monster left in a square",
  },
  techniques: [
    rule(
      {
        id: "none",
        tier: "Easy",
        most: 1,
        for: from({ s: slots })
          .where(({ s }) => seesClue.at(s).eq(0))
          .let(({ s }) => ({
            X: sight(s, mirrorClue).where((x) =>
              all(
                num(2).in(call<SetOf<"num">>("cand", x)),
                call<SetOf<"num">>("cand", x).size.gt(1),
              ),
            ),
          }))
          .where(({ X }) => X.size.gt(0)),
      },
      ({ s, X }) => ({
        conclude: X.every((x) => strike(x, 2)),
        says: {
          terms: { s },
          marks: { stripes: sight(s, mirrorClue) },
          look: say`${stripes("This sightline")} passes no zombie`,
          move: say`${ring("its squares")} can hold none`,
        },
      }),
    ),
    one.cell({
      as: "single",
      tier: "Easy",
      with: ({ c, U }) => ({
        square: trueName,
        move: any(known(c), place(c, first(U))),
      }),
    }),
  ],
  steps: {
    clean: {
      ring: "cell",
      move: say`nothing, since a monster rules out no other square`,
    },
    note: told({ unruled: "flag", vs: "values" }, ({ unruled, vs }) => ({
      ring: "cell",
      wordings: [
        {
          when: unruled,
          look: say`Nothing rules out a monster in ${ring()} yet`,
          move: say`pencil in every one`,
        },
        {
          look: say`Only ${vs} ${plural(vs, "is", "are")} still possible in ${ring()}`,
          move: say`pencil ${plural(vs, "it", "them")} in`,
        },
      ],
    })),
    regionsFull: told({ n: "number" }, ({ n }) => ({
      ring: "cell",
      look: say`Every other monster is ruled out in ${ring()}`,
      move: say`it can only be ${n}`,
    })),
    cull: { terms: { n: "number" }, ring: "cell", move: say`no other square` },
  },
});
