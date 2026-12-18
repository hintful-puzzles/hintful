import { adj4, cell, first, on_grid, range, x, y } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import { marked, outline, plural, ring, say, stripes } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  type Num,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 5, max: 251 });
const h = parameter({ min: 4 });
const mode = parameter({ min: 0, max: 1 });
const allCells = name<SetOf<"cell">>("cells");
const pieceDef = define((a: Cell) =>
  allCells.where((c) => call<"num">("block", c).eq(call<"num">("block", a))),
);
const lead = define((a: Cell) =>
  all(
    call<"num">("block", a).ne(0),
    first(
      allCells.where((c) => call<"num">("block", c).eq(call<"num">("block", a))),
    ).eq(a),
  ),
);
const fits = define((k: Num, x: Num, y: Num) =>
  all(
    on_grid(x, y),
    call<"num">("ground", cell(x, y)).eq(0),
    any(call<"num">("block", cell(x, y)).eq(0), call<"num">("block", cell(x, y)).eq(k)),
    any(call<"num">("field", cell(x, y)).eq(0), k.eq(1)),
  ),
);
const wide = define((a: Cell) =>
  from({ c: allCells })
    .where(({ c }) => call<"num">("block", c).eq(call<"num">("block", a)))
    .max(({ c }) => x(c))
    .minus(
      from({ c: allCells })
        .where(({ c }) => call<"num">("block", c).eq(call<"num">("block", a)))
        .min(({ c }) => x(c)),
    ),
);
const tall = define((a: Cell) =>
  from({ c: allCells })
    .where(({ c }) => call<"num">("block", c).eq(call<"num">("block", a)))
    .max(({ c }) => y(c))
    .minus(
      from({ c: allCells })
        .where(({ c }) => call<"num">("block", c).eq(call<"num">("block", a)))
        .min(({ c }) => y(c)),
    ),
);
const lengthwise = define((a: Cell, n: Cell) =>
  any(all(y(n).eq(y(a)), wide(a).gt(tall(a))), all(x(n).eq(x(a)), tall(a).gt(wide(a)))),
);
const aName = name<never>("a");
const leftName = name<never>("left");
const lands = name<never>("lands");
const onwardName = name<never>("onward");
const waits = name<never>("waits");

export default game({
  game: "slide",
  catalog: {
    name: "Slide",
    description: "Sliding block puzzle",
    objective: "Slide the blocks to let the key block out.",
    collection: "original",
    family: "rearranging",
    similar: "Klotski",
  },
  help: {
    rules: `Slide the blocks into empty spaces to move the blue key block to the
green exit area. Only the key block can slide into the exit gate. Which
ways a block can slide depends on the game mode, and the Type menu has a
section for each:

{{rulesets}}`,
    controls: `Use the mouse or a finger to drag the blocks around. A block follows the
pointer and settles on the nearest space it can actually reach, so you can
aim roughly and let it snap.

You can also play entirely from the keyboard. The arrow keys move a red
cursor around the board. Press Enter or Space on a block to pick it up: it
lights up, and the arrow keys then walk it one square at a time through the
spaces it can reach, refusing any step it cannot make. Press Enter or Space
again to put it down, or Escape, Backspace or Delete to hand it back to where you found it.

However far a block travels in one journey, by drag or by keyboard, it
counts as a single move — and sliding it straight back where it came from
takes that move off again.`,
    sections: [
      {
        heading: "Generating a puzzle",
        body: `Generating a new puzzle takes a moment, and longer on the larger sizes.
With {{choice:ruleset:0}}, the generator solves the board from scratch
after every change it makes, to be sure the puzzle it hands you is
still solvable. Such a board can have at most 48 squares, its walls
included.

With {{choice:ruleset:1}}, it puts blocks down at random, and starts
the puzzle as far from its solution as those blocks can get. It keeps
only a puzzle that would take fewer moves if its blocks could slide in
any direction, so keeping to their lengths always matters. Such a
board has at least 42 squares and at most 63, and is at least 6 wide
and 6 tall. Its solution length limit should be at least 3: it may
find no puzzle with a lower one.`,
      },
    ],
    hints: `**Hint** shows the next move rather than making it. No move in Slide is
forced: every move leaves a board that can still be finished, only in more
moves or fewer. So the hint finds a shortest way to get the key block out
and shows it to you a few moves at a time, each one with what it is for.

${hintMarks}

Most of Slide is getting other blocks out of the way. The key block can
only move once there is room, and making room for it usually means moving
a block that is itself stuck until a third one moves. The hint shows that
errand one move at a time, starting from the far end: each move makes room
for the outlined block, and that block is the next one to move. When the
key block has room, the hint moves it and tells you how few moves it can
now be out in. Now and then the room a move makes is for a block that moves
a little later, or a block stops part way and moves on once there is room.

Every move the hint shows is on a shortest way out. Play some moves of your
own and ask again at any point: the hint finds a way from wherever you are.
The search has a limit, which no board as dealt comes near; if a position
were ever past it, the hint would say so, and *Show solution…* would finish
from the board as it was dealt.`,
    callouts: [
      rule(
        { for: from({ g: allCells }).where(({ g }) => call<"num">("goal", g).eq(1)) },
        ({ g }) => ({
          marks: {
            outline: {
              key: allCells.where((c) =>
                call<"num">("block", c).eq(call<"num">("block", g)),
              ),
            },
          },
          says: say`${outline(marked("key"), "the key block")} has reached the exit`,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h, mode },
  space: { grid: { w, h }, units: [] },
  position: {
    ground: { domain: setOf<"num">(0, 1) },
    field: { domain: setOf<"num">(0, 1) },
    goal: { domain: setOf<"num">(0, 1), once: num(1) },
    block: { domain: range(0, w.times(h)) },
  },
  freedom: { kind: "transition" },
  settings: {
    limit: {
      kind: "number",
      letter: "m",
      kw: "solution-length-limit",
      name: "Solution length limit",
      doc: "The most moves the puzzle's shortest solution may take. A higher limit tends to give a harder puzzle. Enter a negative number for no limit at all.",
      min: 1,
      default: 40,
      words: "max {n} moves",
      none: { letter: "u", words: "no move limit" },
      brief: true,
    },
    mode: {
      kind: "choice",
      gives: "size",
      choices: [
        {
          name: "Any direction",
          code: "",
          rule: "A block can slide up, down, left or right.",
          bounds: { area: { max: 48 } },
        },
        {
          name: "Lengthwise",
          code: "L",
          bounds: { shorter: { min: 6 }, area: { min: 42 } },
          rule: "A block can slide only along its length, a wide one left or right and a tall one up or down. One as wide as it is tall cannot slide.",
        },
      ],
    },
  },
  define: { piece: pieceDef, lead, fits, wide, tall, lengthwise },
  moves: {
    shift: rule(
      {
        for: from({ a: allCells })
          .where(({ a }) => lead(a))
          .in(({ a }) => ({ n: adj4(a) })),
      },
      ({ a, n }) => ({
        when: all(
          any(mode.eq(0), lengthwise(a, n)),
          from({ c: allCells })
            .where(({ c }) => call<"num">("block", c).eq(call<"num">("block", a)))
            .every(({ c }) =>
              fits(
                call<"num">("block", a),
                x(c).plus(x(n)).minus(x(a)),
                y(c).plus(y(n)).minus(y(a)),
              ),
            ),
        ),
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                call<"num">("block", c).eq(call<"num">("block", a)),
              ),
            },
            () => ({ block: num(0) }),
          ),
          rule(
            {
              for: from({ b: allCells })
                .where(({ b }) => call<"num">("block", b).eq(call<"num">("block", a)))
                .let(({ b }) => ({
                  c: cell(x(b).plus(x(n)).minus(x(a)), y(b).plus(y(n)).minus(y(a))),
                })),
            },
            () => ({ block: call<"num">("block", a) }),
          ),
        ],
      }),
    ),
  },
  finish: [
    from({ g: allCells })
      .where(({ g }) => call<"num">("goal", g).eq(1))
      .some(({ g }) => all(call<"num">("block", g).eq(1), lead(g))),
  ],
  steps: {
    makesRoom: {
      ring: "block",
      marks: { outline: ["block"], stripes: ["block"] },
      move: say`
        slide ${ring("the ringed block")} into ${stripes(marked("block"), "the striped space")}
      `,
      effect: say`that makes room for ${outline(marked("block"), "the outlined block")}`,
    },
    makesRoomForKey: {
      ring: "block",
      marks: { stripes: ["block"] },
      move: say`
        slide ${ring("the ringed block")} into ${stripes(marked("block"), "the striped space")}
      `,
      effect: say`that makes room for the key block`,
    },
    movesOn: {
      ring: "block",
      marks: { stripes: ["block"] },
      move: say`
        slide ${ring("the ringed block")} into ${stripes(marked("block"), "the striped space")}
      `,
      effect: say`it moves on again later`,
    },
    keyBlock: told({ left: "number" }, ({ left }) => ({
      ring: "block",
      marks: { stripes: ["block"] },
      move: say`
        slide ${ring("the ringed key block")} into ${stripes(marked("block"), "the striped space")}
      `,
      effect: say`
        after that it can be out in ${plural(left, "1 move", say`${left} moves`)}
      `,
    })),
    keyOut: {
      ring: "block",
      marks: { stripes: ["block"] },
      move: say`
        slide ${ring("the ringed key block")} into ${stripes(marked("block"), "the striped space")}
      `,
      effect: say`that brings it onto the exit`,
    },
  },
  deal: {
    start:
      "a wall round the board and the exit in the right-hand wall behind a forcefield. In any direction, the main block at the top left of a board of single squares; squares taken away and neighbors merged in a shuffled order, each kept only while the solver still finishes the board within the move limit. Lengthwise, bars, bent blocks and slabs put down at random, and the board started furthest from its finish, where it would take fewer moves in any direction",
    starts: {
      by: "mode",
      from: {
        "Any direction": {
          carve: {
            main: allCells.where((c) =>
              all(x(c).ge(1), x(c).le(2), y(c).ge(1), y(c).le(2)),
            ),
            singles: allCells.where((c) =>
              all(
                x(c).ge(1),
                x(c).le(w.minus(2)),
                y(c).ge(1),
                y(c).le(h.minus(2)),
                any(x(c).gt(2), y(c).gt(2)),
              ),
            ),
            layers: {
              ground: allCells.where((c) =>
                all(
                  any(x(c).eq(0), x(c).eq(w.minus(1)), y(c).eq(0), y(c).eq(h.minus(1))),
                  not(
                    all(
                      x(c).eq(w.minus(1)),
                      any(y(c).eq(h.minus(3)), y(c).eq(h.minus(2))),
                    ),
                  ),
                ),
              ),
              field: allCells.where((c) =>
                all(x(c).eq(w.minus(1)), any(y(c).eq(h.minus(3)), y(c).eq(h.minus(2)))),
              ),
              goal: setOf(cell(w.minus(2), h.minus(3))),
            },
            limit: "limit",
          },
        },
        Lengthwise: {
          scatter: {
            main: setOf(cell(1, h.minus(3)), cell(2, h.minus(3))),
            open: allCells.where((c) =>
              all(x(c).ge(1), x(c).le(w.minus(2)), y(c).ge(1), y(c).le(h.minus(2))),
            ),
            crossed: allCells.where((c) => y(c).eq(h.minus(3))),
            shapes: ["##", "###", "###/#..", "###/##.", "###/.#."],
            fill: 0.65,
            least: 5,
            harder: "Any direction",
            layers: {
              ground: allCells.where((c) =>
                all(
                  any(x(c).eq(0), x(c).eq(w.minus(1)), y(c).eq(0), y(c).eq(h.minus(1))),
                  not(all(x(c).eq(w.minus(1)), y(c).eq(h.minus(3)))),
                ),
              ),
              field: setOf(cell(w.minus(1), h.minus(3))),
              goal: setOf(cell(w.minus(2), h.minus(3))),
            },
            limit: "limit",
          },
        },
      },
    },
  },
  hint: {
    planner: { journeys: "shift", budget: 600000 },
    say: [
      {
        step: "keyOut",
        when: all(call<"num">("block", aName).eq(1), leftName.eq(0)),
        ring: pieceDef(aName),
        marks: { stripes: { block: lands } },
      },
      {
        step: "keyBlock",
        when: call<"num">("block", aName).eq(1),
        ring: pieceDef(aName),
        terms: { left: leftName },
        marks: { stripes: { block: lands } },
      },
      {
        step: "movesOn",
        when: onwardName,
        ring: pieceDef(aName),
        marks: { stripes: { block: lands } },
      },
      {
        step: "makesRoomForKey",
        when: call<"num">("block", waits).eq(1),
        ring: pieceDef(aName),
        marks: { stripes: { block: lands } },
      },
      {
        step: "makesRoom",
        ring: pieceDef(aName),
        marks: { outline: { block: pieceDef(waits) }, stripes: { block: lands } },
      },
    ],
  },
  id: [
    { pieces: "block", main: 1, wall: "ground", gate: "field" },
    { at: "goal", before: "," },
    { number: "par", before: ",", optional: true },
  ],
  play: {
    gestures: { shift: { hold: "a", toward: "n" } },
    draw: [{ pieces: "block", main: 1, wall: "ground", gate: "field", goal: "goal" }],
    bounds: { area: { max: 63 } },
    boards: ["6x7m25", "6x7u", "6x8u", "7x7L", "7x8L", "7x9L"],
    noMistakes:
      "Every arrangement of the blocks is a step on the way to the answer, so no move can be wrong, only longer.",
    hintMarks: {
      ring: "the block to slide (*the ringed block*).",
      outline:
        "the block the slide makes room for: its own slide, which comes later, needs a square the ringed block is leaving (*the outlined block*).",
      stripes: "the squares the ringed block slides onto (*the striped space*).",
    },
  },
});
