import { cell, range, x, y } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, ring, say } from "../../language/say.ts";
import {
  all,
  any,
  type Cell,
  call,
  from,
  name,
  not,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../language/term.ts";

const w = parameter({ min: 5 });
const h = parameter({ min: 5 });
const out = define((a: Cell, c: Cell) =>
  any(
    all(call<"num">("way", a).eq(1), x(c).eq(x(a)), y(c).lt(y(a))),
    all(call<"num">("way", a).eq(2), x(c).eq(x(a)), y(c).gt(y(a))),
    all(call<"num">("way", a).eq(3), y(c).eq(y(a)), x(c).lt(x(a))),
    all(call<"num">("way", a).eq(4), y(c).eq(y(a)), x(c).gt(x(a))),
  ),
);
const allCells = name<SetOf<"cell">>("cells");
const clear = define((a: Cell) =>
  from({ c: allCells })
    .where(({ c }) => out(a, c))
    .every(({ c }) => call<"num">("thread", c).eq(0)),
);
const stitches = define((a: Cell) =>
  allCells.where((c) => call<"num">("thread", c).eq(call<"num">("thread", a))),
);
const head = name<never>("head");
const on = name<never>("on");

export default game({
  game: "thrums",
  catalog: {
    name: "Thrums",
    description: "Thread pulling puzzle",
    objective: "Pull every thread out of the cloth without a snag.",
    collection: "own",
    family: "moves",
  },
  help: {
    rules: `Threads are stitched into a cloth, each with a needle at one end. Pull
them all out.

A pulled thread comes out whole, however much it bends, straight on from
its needle to the edge of the cloth. The squares from its needle to the
edge are its *way out*. If another thread is on them, the pulled thread
snags, and the puzzle is lost until you undo.

Every puzzle can be finished.`,
    controls: `${controls}

A mark is a note that one thread waits for another to come out first.
It can be made between any two threads, whether or not it is right, and
it does not change what can be pulled. A thread that waits has a knot by
its needle. Its marks are drawn as arrows while it, or the thread it
waits for, is at the cursor, pressed or picked. A mark goes when either
of its threads comes out. **Check & save** points out any mark whose
second thread is not on the first one's way out.

On a large board, zoom in. To mark two threads that are far apart, pick
the first one, move the board, and then pick the second.`,
    sections: [
      {
        heading: "The order to pull in",
        body: `Pulling a thread moves no other thread, so it can only clear the way
for others. A thread that can come out now still can later, and it
does not matter which of those you pull first.`,
      },
    ],
    hints: `**Hint** explains the next step rather than simply making it. It goes on
from your marks: it takes a thread you have marked as waited for, and
follows what that one waits for, a mark at a time, to a thread that can
come out. With no marks, it shows you a thread that can come out now.

${hintMarks}

If one of your marks is wrong, the hint asks you to fix the highlighted
mistakes first. After a snag, it asks you to undo.`,
    callouts: [
      rule({ for: from({}).let(() => ({ c: cell(0, 0) })) }, ({ c }) => ({
        marks: {
          outline: {
            cloth: allCells.where((d) =>
              call<"num">("thread", d).eq(call<"num">("thread", c)),
            ),
          },
        },
        says: say`
          ${outline(marked("cloth"), "the cloth")} is empty: every thread has
          been pulled
        `,
      })),
    ],
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    thread: { domain: range(0, w.times(h)) },
    way: { domain: setOf<"num">(0, 1, 2, 3, 4) },
    needle: { domain: setOf<"num">(0, 1) },
    snag: { domain: setOf<"num">(0, 1) },
  },
  freedom: { kind: "transition" },
  define: { out, clear, stitches },
  moves: {
    pull: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("needle", a).eq(1)) },
      ({ a }) => ({
        when: clear(a),
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                call<"num">("thread", c).eq(call<"num">("thread", a)),
              ),
            },
            () => ({ thread: num(0), way: num(0), needle: num(0) }),
          ),
        ],
      }),
    ),
    catch: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("needle", a).eq(1)) },
      ({ a }) => ({
        when: not(clear(a)),
        set: [rule({ for: from({}).let(() => ({ c: a })) }, () => ({ snag: num(1) }))],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("thread", c).eq(0))],
  lose: [allCells.some((c) => call<"num">("snag", c).eq(1))],
  steps: {
    waits: {
      ring: "thread",
      marks: { outline: ["thread", "wait"] },
      look: say`
        ${ring("the ringed thread")} must wait for ${outline(marked("thread"), "the outlined thread")}
        on its way out
      `,
      move: say`add ${outline(marked("wait"), "the outlined mark")}`,
    },
    comesOut: {
      ring: "thread",
      look: say`with nothing on its way out, ${ring("the ringed thread")} cannot snag`,
      move: say`pull it`,
    },
  },
  hint: {
    planner: { follows: "pull" },
    say: [
      {
        step: "waits",
        when: on.ne(head),
        ring: stitches(head),
        marks: { outline: { thread: stitches(on), wait: setOf(on) } },
      },
      { step: "comesOut", ring: stitches(head) },
    ],
  },
  deal: {
    start:
      "threads laid one at a time in random places, none on its own way out and none that closes a circle of threads waiting for each other, each then grown at its tail into the empty squares beside it",
    lay: { out: "out", longest: 9 },
  },
  id: [{ paths: "thread", way: "way", head: "needle" }, { blank: "snag" }],
  play: {
    gestures: { pull: { tap: "a", does: "pull its thread", otherwise: "catch" } },
    draw: [{ paths: "thread", stitched: true, lost: "snag" }],
    bounds: { area: { max: 1200 } },
    boards: ["6x8", "8x10", "12x16", "20x26", "30x40"],
    default: "8x10",
    losses: "Snags",
    left: "Threads",
    waits: "thread",
    hintMarks: {
      ring: "the thread to mark or pull (*the ringed thread*).",
      outline:
        "the thread it waits for (*the outlined thread*), and the mark to add between them (*the outlined mark*).",
    },
  },
});
