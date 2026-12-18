import { range, x, y } from "../../../../language/builtins.ts";
import { define, game, parameter } from "../../../../language/game.ts";
import { marked, outline, ring, say } from "../../../../language/say.ts";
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
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const line = define((a: Cell, c: Cell) =>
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
    .where(({ c }) => line(a, c))
    .every(({ c }) => call<"num">("train", c).eq(0)),
);
const cars = define((a: Cell) =>
  allCells.where((c) => call<"num">("train", c).eq(call<"num">("train", a))),
);
const head = name<never>("head");
const on = name<never>("on");

export default game({
  game: "departing",
  help: {
    rules: "Send every train off the board.",
    controls: "A press on a train sends it.",
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    train: { domain: range(0, w.times(h)) },
    way: { domain: setOf<"num">(0, 1, 2, 3, 4) },
    engine: { domain: setOf<"num">(0, 1) },
    crash: { domain: setOf<"num">(0, 1) },
  },
  freedom: { kind: "transition" },
  define: { line, clear, cars },
  moves: {
    send: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("engine", a).eq(1)) },
      ({ a }) => ({
        when: clear(a),
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) =>
                call<"num">("train", c).eq(call<"num">("train", a)),
              ),
            },
            () => ({ train: num(0), way: num(0), engine: num(0) }),
          ),
        ],
      }),
    ),
    collide: rule(
      { for: from({ a: allCells }).where(({ a }) => call<"num">("engine", a).eq(1)) },
      ({ a }) => ({
        when: not(clear(a)),
        set: [rule({ for: from({}).let(() => ({ c: a })) }, () => ({ crash: num(1) }))],
      }),
    ),
  },
  finish: [allCells.every((c) => call<"num">("train", c).eq(0))],
  lose: [allCells.some((c) => call<"num">("crash", c).eq(1))],
  steps: {
    waits: {
      ring: "train",
      marks: { outline: ["train", "wait"] },
      look: say`
        ${outline(marked("train"), "the outlined train")} is on the line out
        of ${ring("the ringed train")}
      `,
      move: say`mark that ${outline(marked("wait"), "one waits on the other")}`,
    },
    leaves: {
      ring: "train",
      look: say`nothing is on the line out of ${ring("the ringed train")}`,
      move: say`send it`,
    },
  },
  hint: {
    planner: { follows: "send" },
    say: [
      {
        step: "waits",
        when: on.ne(head),
        ring: cars(head),
        marks: { outline: { train: cars(on), wait: setOf(on) } },
      },
      { step: "leaves", ring: cars(head) },
    ],
  },
  deal: {
    start: "trains laid one at a time, each able to leave",
    lay: { out: "line", longest: 6 },
  },
  id: [{ paths: "train", way: "way", head: "engine" }, { blank: "crash" }],
  play: {
    gestures: { send: { tap: "a", does: "send its train", otherwise: "collide" } },
    draw: [{ paths: "train" }],
    boards: ["3x2", "4x3"],
    losses: "Crashes",
    left: "Trains",
    waits: "train",
    hintMarks: {
      ring: "the train to mark or send.",
      outline: "the train it waits on, and the mark between them.",
    },
  },
});
