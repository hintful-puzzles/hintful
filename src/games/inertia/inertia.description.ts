import {
  adj8,
  cell,
  first,
  index,
  nth,
  range,
  ray,
  x,
  y,
} from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  marked,
  outline,
  plural,
  ring,
  say,
  spelled,
  when,
} from "../../language/say.ts";
import {
  all,
  any,
  type Bool,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  type Term,
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 99 });
const h = parameter({ min: 2, max: 99 });
const halts = define((R: Term<SetOf<"cell">>, c: Cell) =>
  any(
    call<"num">("kind", c).eq(2),
    call<"num">("kind", c).eq(3),
    index(c, R).plus(1).eq(R.size),
    call<"num">("kind", nth(R, index(c, R).plus(1))).eq(4),
  ),
);
const end = define((b: Cell, n: Cell) =>
  first(
    from({})
      .let(() => ({ R: ray(b, n) }))
      .in(({ R }) => ({ c: R }))
      .where(({ R, c }) => halts(R, c))
      .set(({ c }) => c),
  ),
);
const toward = define((b: Cell, c: Cell, n: Cell) =>
  cell(x(b).plus(x(c)).minus(x(n)), y(b).plus(y(c)).minus(y(n))),
);
const rests = define(
  (c: Cell): Bool =>
    any(
      call<"num">("ball", c).eq(1),
      all(
        call<"num">("kind", c).ne(2),
        from({ n: adj8(c) })
          .in(({ n }) => ({ b: ray(c, n) }))
          .where(({ n, b }) =>
            all(rests(b), call<"num">("kind", toward(b, c, n)).ne(4)),
          )
          .some(({ n, b }) => end(b, toward(b, c, n)).eq(c)),
      ),
    ),
);
const swept = define((g: Cell) =>
  from({ n: adj8(g) })
    .in(({ n }) => ({ b: ray(g, n) }))
    .where(({ n, b }) => all(rests(b), call<"num">("kind", toward(b, g, n)).ne(4)))
    .let(({ n, b }) => ({ s: toward(b, g, n) }))
    .let(({ b, s }) => ({ R: ray(b, s) }))
    .some(({ b, s, R }) => index(g, R).le(index(end(b, s), R))),
);
const returns = define(
  (c: Cell): Bool =>
    all(
      call<"num">("kind", c).ne(2),
      any(
        call<"num">("ball", c).eq(1),
        from({ n: adj8(c) })
          .in(({ n }) => ({ b: ray(c, n) }))
          .where(({ n }) => call<"num">("kind", n).ne(4))
          .some(({ n }) => returns(end(c, n))),
      ),
    ),
);
const round = define((g: Cell) =>
  all(
    call<"num">("kind", g).eq(0),
    from({ n: adj8(g) })
      .in(({ n }) => ({ b: ray(g, n) }))
      .where(({ n, b }) => all(rests(b), call<"num">("kind", toward(b, g, n)).ne(4)))
      .let(({ n, b }) => ({ s: toward(b, g, n) }))
      .let(({ b, s }) => ({ R: ray(b, s) }))
      .some(({ b, s, R }) =>
        all(index(g, R).le(index(end(b, s), R)), returns(end(b, s))),
      ),
  ),
);
const stopSquare = define((c: Cell) => call<"num">("kind", c).eq(3));
const allCells = name<SetOf<"cell">>("cells");
const onlyName = name<never>("only");
const extrasName = name<never>("extras");
const sweepsName = name<never>("sweeps");
const nName = name<never>("n");
const goal = name<never>("goal");
const wayName = name<never>("way");
const unsettled = name<never>("unsettled");
const verdict = name<never>("verdict");
const grabs = name<never>("grabs");
const strandedName = name<never>("stranded");
const grabName = name<never>("grab");
const left = name<never>("left");

export default game({
  game: "inertia",
  catalog: {
    name: "Inertia",
    description: "Gem-collecting puzzle",
    objective: "Collect all the gems without running into any of the mines.",
    collection: "original",
    family: "moves",
  },
  help: {
    rules: `Slide the ball around the grid picking up the gems. Every time the
ball moves, it will keep sliding until it either hits a wall, or
stops on a stop square (the broken circles). Try to collect every
gem without running into any of the mines.

If you hit a mine and explode, you can Undo and continue playing; the
game will track how many times you died.`,
    controls: `Use the numeric keypad to slide the ball horizontally, vertically or
diagonally. Alternatively, click on the grid to make the ball move
towards where you clicked.

You can also press on the ball itself and drag out the way you want it
to go: an arrow on the ball shows the direction, and letting go sends
it. Let go on the ball to call the slide off. This works with a finger
as well.

The arrow keys slide the ball horizontally and vertically, and the
digit keys work like the numeric keypad even without one: 8 is up, 9
up and right, 6 right, and so on round.`,
    hints: `**Hint** shows the next slide rather than simply making it. Nothing in
Inertia is forced by logic, so the hint goes for the gem the fewest
slides away that the ball can take without leaving any other gem out of
reach, and tells you what each slide does on the way.

${hintMarks}

The thing the hint keeps reminding you of is the rule that catches
everyone out: **you don't choose where you stop.** A slide that collects
says what brings the ball to a halt — a wall, or a stop square. When a
slide could grab the outlined gem but would leave the ball somewhere it
can never reach other gems from, the hint says so and goes another way.
When the ball has only one way to go, because walls block the rest or
every other way runs onto a mine, it says that too.

Using the hint is not the same as using *Show solution…*: only the
solution marks the game as auto-solved.

The hint refuses when there is nothing it can do from here: if the ball
is dead, or has already left a gem where it can never be reached, it
asks you to undo back to a position where it can, and outlines the gems
it can no longer reach. When every gem can still be reached but no route
collects them all, it says that no solution can be found from this
position, and outlines nothing.

**Check & save** asks the hint the same thing, and won't save a position
it would ask you to undo from.`,
    callouts: [
      rule(
        { for: from({ c: allCells }).where(({ c }) => call<"num">("ball", c).eq(1)) },
        ({ c }) => ({
          marks: { outline: { ball: setOf(c) } },
          says: say`
            every gem is picked up, and ${outline(marked("ball"), "the ball")}
            may finish wherever it stops
          `,
        }),
      ),
      rule(
        {
          for: from({ c: allCells }).where(({ c }) =>
            all(call<"num">("kind", c).eq(3), call<"num">("ball", c).eq(0)),
          ),
        },
        ({ c }) => ({
          marks: { outline: { stop: setOf(c) } },
          says: say`
            ${outline(marked("stop"), "a stop square")} stops the ball, as a wall
            does
          `,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    kind: { domain: range(0, 4) },
    ball: { domain: range(0, 1), once: num(1) },
  },
  freedom: { kind: "transition" },
  define: { halts, end, toward, rests, swept, returns, round, stopSquare },
  views: ["stopSquare", "round"],
  moves: {
    slide: rule(
      {
        for: from({ b: allCells })
          .where(({ b }) => call<"num">("ball", b).eq(1))
          .in(({ b }) => ({ n: adj8(b) }))
          .where(({ n }) => call<"num">("kind", n).ne(4)),
      },
      ({ b, n }) => ({
        set: [
          rule(
            {
              for: from({})
                .let(() => ({ t: end(b, n) }))
                .let(() => ({ R: ray(b, n) }))
                .in(({ R }) => ({ c: R }))
                .where(({ t, R, c }) =>
                  all(index(c, R).le(index(t, R)), call<"num">("kind", c).eq(1)),
                ),
            },
            () => ({ kind: num(0) }),
          ),
          rule({ for: from({}).let(() => ({ c: b })) }, () => ({ ball: num(0) })),
          rule({ for: from({}).let(() => ({ c: end(b, n) })) }, () => ({
            ball: num(1),
          })),
        ],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("kind", c).ne(1))],
  lose: [
    allCells.some((c) =>
      all(call<"num">("ball", c).eq(1), call<"num">("kind", c).eq(2)),
    ),
  ],
  deadEnds: {
    stranded: all(
      not(
        allCells.some((c) =>
          all(call<"num">("ball", c).eq(1), call<"num">("kind", c).eq(2)),
        ),
      ),
      from({ g: allCells })
        .where(({ g }) => call<"num">("kind", g).eq(1))
        .some(({ g }) => not(swept(g))),
    ),
  },
  steps: {
    collect: {
      ring: "arrow",
      terms: {
        way: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
        extras: "number",
        only: "flag",
        mines: "flag",
      },
      marks: { outline: ["gem"] },
      wordings: [
        {
          when: all(onlyName, extrasName.eq(0)),
          look: when(
            name<never>("mines"),
            "every other way you can go runs you onto a mine",
            "walls block every other direction",
          ),
          move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
          effect: say`it sweeps up ${outline(marked("gem"), "the outlined gem")}`,
        },
        {
          when: onlyName,
          look: when(
            name<never>("mines"),
            "every other way you can go runs you onto a mine",
            "walls block every other direction",
          ),
          move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
          effect: say`
            it sweeps up ${plural(
              name<never>("extras"),
              "a gem",
              say`${spelled(name<never>("extras"))} gems`,
            )} and then ${outline(marked("gem"), "the outlined gem")}
          `,
        },
        {
          when: extrasName.eq(0),
          move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
          effect: say`it sweeps up ${outline(marked("gem"), "the outlined gem")}`,
        },
        {
          move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
          effect: say`
            it sweeps up ${plural(
              name<never>("extras"),
              "a gem",
              say`${spelled(name<never>("extras"))} gems`,
            )} and then ${outline(marked("gem"), "the outlined gem")}
          `,
        },
      ],
    },
    forced: {
      ring: "arrow",
      terms: {
        way: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
        mines: "flag",
      },
      marks: { outline: ["gem"] },
      aim: outline(marked("gem"), "the outlined gem"),
      look: when(
        name<never>("mines"),
        "every other way you can go runs you onto a mine",
        "walls block every other direction",
      ),
      move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
    },
    strands: {
      ring: "arrow",
      terms: {
        way: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
        grab: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
        stranded: "number",
      },
      marks: { outline: ["gem"] },
      look: say`
        sliding ${name<never>("grab")} grabs ${outline(marked("gem"), "the outlined gem")}
        but strands ${plural(
          name<never>("stranded"),
          "a gem",
          say`${spelled(name<never>("stranded"))} gems`,
        )}
      `,
      answers: say`One safe way`,
      move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
    },
    declined: {
      ring: "arrow",
      terms: {
        way: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
      },
      marks: { outline: ["gem"] },
      aim: outline(marked("gem"), "the outlined gem"),
      look: say`you could grab it now, but the route goes another way`,
      move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
    },
    positioning: {
      ring: "arrow",
      terms: {
        way: [
          "north",
          "north-east",
          "east",
          "south-east",
          "south",
          "south-west",
          "west",
          "north-west",
        ],
        oneMore: "flag",
      },
      marks: { outline: ["gem"] },
      aim: outline(marked("gem"), "the outlined gem"),
      look: say`no slide reaches it yet`,
      move: say`slide ${name<never>("way")} (${ring("the ringed arrow")})`,
      effect: when(
        name<never>("oneMore"),
        "one more slide sweeps it up",
        "it works the ball toward it",
      ),
    },
  },
  id: [
    { values: "kind", letters: "bgmsw", mark: { layer: "ball", letter: "S", of: 3 } },
  ],
  play: {
    gestures: { slide: { aim: "b", toward: "n" } },
    draw: [
      { cells: "kind", painters: ["floor", "gem", "mine", "stop", "wall"] },
      { mover: "ball" },
    ],
    bounds: { area: { min: 6 } },
    boards: ["8x10", "12x15", "16x20"],
    losses: "Deaths",
    left: "Gems",
    noMistakes:
      "Any route that collects every gem wins, so there is no answer to check a move against.",
    hintMarks: {
      ring: "the slide to make: the way to send the ball.",
      outline: "the gem the slide is going for.",
    },
  },
  deal: {
    sprinkle: {
      layer: "kind",
      counts: { 2: w.times(h).over(5), 3: w.times(h).over(5), 4: w.times(h).over(5) },
      once: { layer: "ball", on: "stopSquare" },
      fill: { value: 1, count: w.times(h).over(5), where: "round" },
      keep: { near: 2, patience: 50 },
    },
  },
  hint: {
    planner: { tours: "slide", collects: 1, strands: "stranded", budget: 200000 },
    undo: {
      stranded: say`
        the ball can no longer reach ${outline(
          marked("gem"),
          "the outlined gem",
          "the outlined gems",
        )}
      `,
    },
    say: [
      {
        step: "collect",
        when: sweepsName.gt(0),
        ring: setOf(nName),
        marks: { outline: { gem: setOf(goal) } },
        terms: {
          way: wayName,
          extras: sweepsName.minus(1),
          only: verdict.ne(unsettled),
          mines: verdict.eq(onlyName),
        },
      },
      {
        step: "forced",
        when: verdict.ne(unsettled),
        ring: setOf(nName),
        marks: { outline: { gem: setOf(goal) } },
        terms: { way: wayName, mines: verdict.eq(onlyName) },
        relation: "judged",
      },
      {
        step: "strands",
        when: all(grabs, strandedName.gt(0)),
        ring: setOf(nName),
        marks: { outline: { gem: setOf(goal) } },
        terms: { way: wayName, grab: grabName, stranded: strandedName },
      },
      {
        step: "declined",
        when: grabs,
        ring: setOf(nName),
        marks: { outline: { gem: setOf(goal) } },
        terms: { way: wayName },
      },
      {
        step: "positioning",
        ring: setOf(nName),
        marks: { outline: { gem: setOf(goal) } },
        terms: { way: wayName, oneMore: left.eq(2) },
      },
    ],
  },
});
