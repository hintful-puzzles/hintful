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
} from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { hintMarks } from "../../../../language/help.ts";
import {
  marked,
  outline,
  plural,
  ring,
  say,
  spelled,
  when,
} from "../../../../language/say.ts";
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
} from "../../../../language/term.ts";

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
  game: "gliding",
  help: {
    rules: "Collect every gem, and keep the ball off the mines.",
    controls:
      "A tap beside the ball, or an arrow key, slides it that way; or drag from the ball the way it goes and let go.",
    hints: `**Hint** shows the next slide, to the gem the fewest slides away that
the ball can take without leaving another out of reach.

${hintMarks}`,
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
          move: say`slide ${ring(say`${name<never>("way")}`)}`,
          effect: say`it sweeps up ${outline(marked("gem"), "the outlined gem")}`,
        },
        {
          when: onlyName,
          look: when(
            name<never>("mines"),
            "every other way you can go runs you onto a mine",
            "walls block every other direction",
          ),
          move: say`slide ${ring(say`${name<never>("way")}`)}`,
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
          move: say`slide ${ring(say`${name<never>("way")}`)}`,
          effect: say`it sweeps up ${outline(marked("gem"), "the outlined gem")}`,
        },
        {
          move: say`slide ${ring(say`${name<never>("way")}`)}`,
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
      move: say`slide ${ring(say`${name<never>("way")}`)}`,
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
      move: say`slide ${ring(say`${name<never>("way")}`)}`,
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
      look: say`you could grab it now, but the route comes at it from another side`,
      move: say`slide ${ring(say`${name<never>("way")}`)}`,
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
      move: say`slide ${ring(say`${name<never>("way")}`)}`,
      effect: when(
        name<never>("oneMore"),
        "one more slide sweeps it up",
        "it works the ball round toward it",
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
    boards: ["5x4"],
    losses: "Deaths",
    noMistakes: "Any route that collects every gem wins.",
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
