import { adj4, cell, range } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { marked, outline, ring, say } from "../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 1 });
const h = parameter({ min: 1 });
const colors = parameter({ min: 1, max: 10 });
const limit = parameter({ min: 0 });
const corner = define(cell(0, 0));
const flooded = define(
  (c: Cell): Bool =>
    any(
      c.eq(corner),
      all(
        call<"num">("color", c).eq(call<"num">("color", corner)),
        adj4(c).some((n) => flooded(n)),
      ),
    ),
);
const gains = define(
  (k: Num, c: Cell): Bool =>
    all(
      call<"num">("color", c).eq(k),
      not(flooded(c)),
      adj4(c).some((n) => any(flooded(n), gains(k, n))),
    ),
);
const allCells = name<SetOf<"cell">>("cells");
const flat = define(
  allCells.every((c) => call<"num">("color", c).eq(call<"num">("color", corner))),
);
const integers = name<never>("integers");
const moves = name<"num">("moves");
const ringName = name<never>("ring");
const kName = name<never>("k");

export default game({
  game: "flood",
  catalog: {
    name: "Flood",
    aliases: ["Flood It"],
    description: "Flood-filling puzzle",
    objective: "Turn the grid the same color in as few flood fills as possible.",
    collection: "original",
    family: "moves",
  },
  help: {
    rules: `Try to get the whole grid to be the same color within the given
number of moves, by repeatedly flood-filling the top left corner in
different colors. A board that runs out of moves is lost, and takes no
more fills: undo to try another way.`,
    controls: "{{controls}}",
    hints: `**Hint** names the next color to fill with — *"Fill with orange: it joins
the ringed squares to your region"*.

${hintMarks}

Nothing in Flood is forced by logic, so
the hint plays a few fills ahead and picks the one that looks best; it
does not promise the shortest way to finish. The move limit is set by
the same planner playing from the start, plus the extra moves the game
allows, so following the hint from the first move finishes in time.`,
    callouts: [
      rule({ for: from({}).let(() => ({ c: corner })) }, ({ c }) => ({
        marks: { outline: { corner: setOf(c) } },
        says: say`
          fills from ${outline(marked("corner"), "the top left corner")} have
          made the whole grid one color
        `,
      })),
    ],
  },
  produces: "position",
  sizes: { w, h, colors, limit },
  space: { grid: { w, h }, units: [] },
  position: {
    color: { domain: range(0, colors.minus(1)) },
    moves: { domain: integers, over: "board", checked: range(0, limit.plus(1)) },
  },
  freedom: { kind: "transition" },
  define: { corner, flooded, gains, flat },
  moves: {
    fill: rule(
      {
        for: from({ k: range(0, colors.minus(1)) }).where(({ k }) =>
          k.ne(call<"num">("color", corner)),
        ),
      },
      ({ k }) => ({
        when: not(flat),
        set: [
          rule({ for: from({ c: allCells }).where(({ c }) => flooded(c)) }, () => ({
            color: k,
          })),
          { moves: moves.plus(1) },
        ],
      }),
    ),
  },
  finish: [flat, moves.le(limit)],
  lose: [all(moves.ge(limit), not(flat))],
  deadEnds: {
    short: moves
      .plus(
        range(0, colors.minus(1)).count((k) =>
          from({ c: allCells })
            .where(({ c }) => not(flooded(c)))
            .some(({ c }) => call<"num">("color", c).eq(k)),
        ),
      )
      .gt(limit),
  },
  steps: {
    fill: told({ color: "number" }, ({ color }) => ({
      ring: "cell",
      marks: {},
      wordings: [
        { when: ringName.size.eq(0), move: say`fill with ${color}` },
        {
          move: say`fill with ${color}`,
          effect: say`
            it joins ${ring("the ringed square", "the ringed squares")} to your
            region
          `,
        },
      ],
    })),
  },
  settings: {
    colors: {
      kind: "number",
      gives: "size",
      letter: "c",
      kw: "colors",
      name: "Colors",
      doc: "How many different colors the grid is filled with.",
      min: 3,
      max: 10,
      default: 6,
      words: "{n} colors",
    },
    extra: {
      kind: "number",
      letter: "m",
      kw: "extra-moves-permitted",
      name: "Extra moves permitted",
      doc: "How much slack the move limit gives you. The game plays the board through itself when it deals it, and the limit is the number of fills it took plus this many. At 0 you have to match or beat the game's own count.",
      min: 0,
      default: 5,
      words: "{n} extra moves",
      unsaid: 0,
    },
  },
  deal: {
    start:
      "each square a color at random, dealt again where all are one, the limit the fills the game's planner takes from the start and the extra moves the board allows",
    random: "color",
    limit: { size: "limit", extra: "extra" },
  },
  id: [
    { values: "color", digits: true },
    { number: "limit", before: "," },
    { blank: "moves" },
  ],
  play: {
    gestures: {
      fill: {
        tap: "k",
        of: "color",
        does: "flood-fill the top left corner with that square's color",
      },
    },
    draw: [{ colors: "color", bounds: "unlike", from: corner }],
    bounds: { area: { min: 2 } },
    boards: {
      Easy: ["12x12c6m5"],
      Medium: ["12x12c6m2", "14x18c6m2"],
      Hard: ["12x12c6m0", "14x18c6m0"],
      "(unnamed)": ["12x12c3m0", "12x12c4m0"],
    },
    default: "12x12c6m5",
    limit: "limit",
    losses: "Out of moves",
    noMistakes:
      "Any sequence of floods that fills the grid within the move limit wins, so there is no single answer to check a move against.",
    hintMarks: {
      ring: "what the step decides: a ring round every square the named color's fill would join to your region, so you can see what it gains: *the ringed squares*, in its words.",
    },
  },
  hint: {
    planner: { looks: "fill", layer: "color", from: corner, depth: 3 },
    say: [
      {
        step: "fill",
        ring: allCells.where((c) => gains(kName, c)),
        terms: { color: kName },
      },
    ],
  },
});
