import { adj4, adj8, cell, on_grid, range, x, y } from "../../language/builtins.ts";
import { define, game, parameter } from "../../language/game.ts";
import { hintMarks } from "../../language/help.ts";
import {
  marked,
  outline,
  type Ref,
  ring,
  say,
  stripes,
  when,
} from "../../language/say.ts";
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
  num,
  rule,
  type SetOf,
  setOf,
} from "../../language/term.ts";

const w = parameter({ min: 1, max: 99 });
const h = parameter({ min: 1, max: 99 });
const free = define((c: Cell) =>
  all(call<"num">("ground", c).eq(0), call<"num">("barrel", c).eq(0)),
);
const takes = define((c: Cell) =>
  all(call<"num">("barrel", c).eq(0), call<"num">("ground", c).ne(1)),
);
const reach = define(
  (c: Cell): Bool =>
    any(
      call<"num">("man", c).eq(1),
      all(
        free(c),
        adj4(c).some((n) => reach(n)),
      ),
    ),
);
const open = define((x: Num, y: Num) =>
  all(on_grid(x, y), call<"num">("ground", cell(x, y)).ne(1)),
);
const allCells = name<SetOf<"cell">>("cells");
const tight = define(
  all(
    allCells.every((c) => call<"num">("ground", c).lt(2)),
    allCells
      .count((c) => call<"num">("barrel", c).eq(1))
      .le(allCells.count((c) => call<"num">("target", c).eq(1))),
  ),
);
const homeward = define(
  (c: Cell): Bool =>
    all(
      call<"num">("ground", c).ne(1),
      any(
        call<"num">("target", c).eq(1),
        from({ n: adj4(c) })
          .where(({ n }) =>
            all(
              call<"num">("ground", n).ne(1),
              open(num(2).times(x(c)).minus(x(n)), num(2).times(y(c)).minus(y(n))),
            ),
          )
          .some(({ n }) => homeward(n)),
      ),
    ),
);
const loose = define(
  (c: Cell): Bool =>
    from({ n: adj4(c) })
      .where(({ n }) =>
        all(
          call<"num">("ground", n).ne(1),
          open(num(2).times(x(c)).minus(x(n)), num(2).times(y(c)).minus(y(n))),
        ),
      )
      .let(({ n }) => ({
        a: cell(num(2).times(x(c)).minus(x(n)), num(2).times(y(c)).minus(y(n))),
      }))
      .some(({ n, a }) =>
        all(
          any(homeward(n), homeward(a)),
          any(call<"num">("barrel", n).eq(0), loose(n)),
          any(call<"num">("barrel", a).eq(0), loose(a)),
        ),
      ),
);
const push = (way: Ref) => say`push ${ring("this barrel")} ${way}`;
const it = (own: Bool) =>
  when(own, "it", outline(marked("victim"), "the outlined barrel"));
const cName = name<never>("c");
const corner = name<never>("corner");
const whyName = name<never>("why");
const dead = name<never>("dead");
const trap = name<never>("trap");
const oName = name<never>("o");
const tName = name<never>("t");
const wayName = name<never>("way");
const ownName = name<never>("own");
const victim = name<never>("victim");
const rival = name<never>("rival");
const only = name<never>("only");
const verdict = name<never>("verdict");
const onlyThese = name<never>("onlyThese");
const goods = name<never>("goods");
const alsoThese = name<never>("alsoThese");
const shuts = name<never>("shuts");
const blocked = name<never>("blocked");
const lands = name<never>("lands");
const frees = name<never>("frees");
const firstName = name<never>("first");
const run = name<never>("run");
const next = name<never>("next");
const lastName = name<never>("last");

export default game({
  game: "sokoban",
  catalog: {
    name: "Sokoban",
    description: "Barrel-pushing puzzle",
    objective: "Push all the barrels into the target squares.",
    collection: "original",
    family: "moves",
    similar: "Sokoban (倉庫番)",
  },
  help: {
    rules: `Push each barrel (a {{pair:0}}) into a target (a ring). Barrels can
be pushed up, down, left or right, but not into another barrel or the wall.`,
    controls: `Tap or click any square you can reach to walk there, the shortest
way round. Walking never pushes a barrel.

To push, drag a barrel the way you want it to go, and you walk round
behind it first; or press on your character and drag toward a barrel
beside you. An arrow, and an outline on the square it ends on,
show where the barrel will stop: one square
further for each square you drag, as far as it can go before a wall
or another barrel. A barrel you can't get behind shows no arrow. Let
go to push. Drag back to where you started before letting go to
change your mind.

With a keyboard, use the arrow keys or the numeric keypad. Each press
takes one step, and walking into a barrel pushes it. The digit keys
work like the numeric keypad even without one: 8 is up, 2 down, 4
left and 6 right, and 7, 9, 1 and 3 step diagonally. A diagonal step
only walks, and only past a corner with room to go round it.`,
    hints: `**Hint** shows the next push rather than making it. No push in Sokoban
is forced by logic, so the hint searches for a line of pushes that gets
every barrel onto a target and shows you one push from it: the barrel
rings, and so does the square it goes into. Played by the hint, the
push walks you round to the barrel first.

${hintMarks}

You can never pull a barrel, so the pushes to watch for are the ones you
can't take back. A barrel pushed into a **corner** can never come out. A
barrel pushed against a wall can only slide along it, and if no target
lies that way it can never reach one. Two barrels side by side against a
wall, or four in a square, can never move again. Any of these off a
target means the puzzle can no longer be finished.

So the first thing the hint looks for is another way to push the same
barrel that would leave it, or a barrel beside it, stuck like that. It
stripes that push and shows one that keeps the barrel free.

Otherwise, when the search has checked the barrel's other pushes, the
hint says what it found: it draws an arrow on each way the barrel can
still be pushed and finish, the suggested one among them, and says when
no other way can.

Most of the skill in Sokoban is the order the barrels go home in, so
that is what the hint says next, where it applies:

- **Fill that one first.** Pushing a barrel onto a target takes a
  square to push it from and a square to stand on. When a barrel on
  another target would take up one of those, the hint outlines that
  other target and fills the ringed one first. Two targets at the end
  of a corridor are the usual case: the far one first.
- **This barrel keeps the outlined barrel from reaching a target.** As
  the board stands, the outlined barrel can't be pushed to any empty
  target, whether because the ringed barrel is on its path or because
  it is where you would have to stand. Once the ringed barrel is
  pushed, the outlined one can be taken to a target without moving
  anything else.
- **A run of pushes puts this barrel on a target.** When the search's
  line pushes one barrel several times running and ends with it on a
  target, the hint shows the pushes one after another, counting them
  above the sentence.

When none of that applies, it says what the push does that you can
see: that it puts the barrel on a target, or that it lets you out when
barrels have shut you into a small part of the board.

The hint refuses when there is nothing to search for: if a barrel off
its target is already stuck, it outlines it and asks you to undo, and it asks the same when the search proves no line of pushes from
here can finish. A position can also be too tangled for the search to
settle, and the hint says so; *Show solution…* then shows the finished
board, from the board as it was dealt if not from yours. Boards are dealt
so that the hint can see them through from the start; only a custom board
much larger than the ones on the Type menu may be past it.

**Check & save** asks the same question, since Sokoban has no single
answer to check your pushes against: it won't save a position the hint
would ask you to undo from, and outlines the stuck barrel.`,
    callouts: [
      rule(
        {
          for: from({ c: allCells }).where(({ c }) =>
            all(call<"num">("barrel", c).eq(1), call<"num">("target", c).eq(1)),
          ),
        },
        ({ c }) => ({
          marks: { outline: { barrel: setOf(c) } },
          says: say`
            ${outline(marked("barrel"), "a barrel")} has been pushed into a
            target
          `,
        }),
      ),
    ],
  },
  produces: "position",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  position: {
    ground: { domain: setOf<"num">(0, 1, 2, 3) },
    target: { domain: setOf<"num">(0, 1), on: call<"num">("ground", cName).eq(0) },
    barrel: { domain: setOf<"num">(0, 1), on: call<"num">("ground", cName).eq(0) },
    label: { domain: range(0, 26), carried: true },
    man: {
      domain: setOf<"num">(0, 1),
      once: num(1),
      on: all(call<"num">("ground", cName).eq(0), call<"num">("barrel", cName).eq(0)),
    },
  },
  freedom: { kind: "transition" },
  id: [
    {
      table: ["ground", "target", "barrel", "label", "man"],
      rows: {
        s: [0, 0, 0, 0, 0],
        w: [1, 0, 0, 0, 0],
        p: [2, 0, 0, 0, 0],
        d: [3, 0, 0, 0, 0],
        t: [0, 1, 0, 0, 0],
        b: [0, 0, 1, 0, 0],
        f: [0, 1, 1, 0, 0],
        u: [0, 0, 0, 0, 1],
        v: [0, 1, 0, 0, 1],
      },
      series: {
        letters: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
        layer: "label",
        row: [0, 0, 1, 1, 0],
      },
    },
  ],
  define: { free, takes, reach, open, tight, homeward, loose },
  moves: {
    step: rule(
      {
        for: from({ b: allCells })
          .where(({ b }) => call<"num">("man", b).eq(1))
          .in(({ b }) => ({ t: adj8(b) }))
          .where(({ b, t }) =>
            all(
              free(t),
              any(
                x(t).eq(x(b)),
                y(t).eq(y(b)),
                free(cell(x(t), y(b))),
                free(cell(x(b), y(t))),
              ),
            ),
          ),
      },
      ({ b, t }) => ({
        set: [
          rule({ for: from({}).let(() => ({ c: b })) }, () => ({ man: num(0) })),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ man: num(1) })),
        ],
      }),
    ),
    walk: rule(
      {
        for: from({ t: allCells }).where(({ t }) =>
          all(call<"num">("man", t).eq(0), reach(t)),
        ),
      },
      ({ t }) => ({
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) => call<"num">("man", c).eq(1)),
            },
            () => ({ man: num(0) }),
          ),
          rule({ for: from({}).let(() => ({ c: t })) }, () => ({ man: num(1) })),
        ],
      }),
    ),
    push: rule(
      {
        for: from({ s: allCells })
          .where(({ s }) => reach(s))
          .in(({ s }) => ({ o: adj4(s) }))
          .where(({ s, o }) =>
            all(
              call<"num">("barrel", o).eq(1),
              on_grid(num(2).times(x(o)).minus(x(s)), num(2).times(y(o)).minus(y(s))),
            ),
          )
          .let(({ s, o }) => ({
            t: cell(num(2).times(x(o)).minus(x(s)), num(2).times(y(o)).minus(y(s))),
          }))
          .where(({ t }) => takes(t)),
      },
      ({ o, t }) => ({
        set: [
          rule(
            {
              for: from({ c: allCells }).where(({ c }) => call<"num">("man", c).eq(1)),
            },
            () => ({ man: num(0) }),
          ),
          rule({ for: from({}).let(() => ({ c: o })) }, () => ({
            man: num(1),
            barrel: num(0),
            label: num(0),
          })),
          rule(
            {
              for: from({})
                .let(() => ({ c: t }))
                .where(() => call<"num">("ground", t).eq(0)),
            },
            () => ({ barrel: num(1), label: call<"num">("label", o) }),
          ),
          rule(
            {
              for: from({})
                .let(() => ({ c: t }))
                .where(() => call<"num">("ground", t).eq(2)),
            },
            () => ({ ground: num(0) }),
          ),
        ],
      }),
    ),
  },
  finish: [
    any(
      allCells.every((c) =>
        any(call<"num">("barrel", c).eq(0), call<"num">("target", c).eq(1)),
      ),
      allCells.every((c) =>
        all(
          call<"num">("ground", c).lt(2),
          any(call<"num">("target", c).eq(0), call<"num">("barrel", c).eq(1)),
        ),
      ),
    ),
  ],
  deadEnds: {
    dead: all(
      tight,
      from({ c: allCells })
        .where(({ c }) =>
          all(call<"num">("barrel", c).eq(1), call<"num">("target", c).eq(0)),
        )
        .some(({ c }) => not(homeward(c))),
    ),
    jammed: all(
      tight,
      from({ c: allCells })
        .where(({ c }) =>
          all(call<"num">("barrel", c).eq(1), call<"num">("target", c).eq(0)),
        )
        .some(({ c }) => not(loose(c))),
    ),
  },
  steps: {
    trap: {
      ring: "push",
      terms: {
        way: ["left", "up", "right", "down"],
        why: ["corner", "dead", "frozen"],
        own: "flag",
      },
      marks: { outline: ["victim"], stripes: ["push"] },
      answers: say`One way to avoid that`,
      move: say`push it ${name<never>("way")}`,
      wordings: [
        {
          when: whyName.eq(corner),
          look: say`
            ${ring("this barrel")}'s ${stripes(marked("push"), "striped push")}
            would wedge ${it(name<never>("own"))} in a corner it can never leave
          `,
        },
        {
          when: whyName.eq(dead),
          look: say`
            ${ring("this barrel")}'s ${stripes(marked("push"), "striped push")}
            would leave ${it(name<never>("own"))} where no push can bring it to a
            target
          `,
        },
        {
          look: say`
            ${ring("this barrel")}'s ${stripes(marked("push"), "striped push")}
            would jam ${it(name<never>("own"))} so it can never move
          `,
        },
      ],
    },
    only: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      look: say`No other push of ${ring("this barrel")} can still finish`,
      move: say`push it ${name<never>("way")}`,
    },
    onlyThese: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["push"] },
      look: say`
        ${ring("this barrel")} can still finish only along ${outline(marked("push"), "the arrow", "the arrows")}
      `,
      move: say`push it ${name<never>("way")}`,
    },
    alsoThese: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["push"] },
      look: say`
        ${ring("this barrel")} can still finish along ${outline(marked("push"), "the arrow", "the arrows")},
        but not every way
      `,
      move: say`push it ${name<never>("way")}`,
    },
    fillFirst: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["goal"] },
      look: say`
        A barrel on ${outline(marked("goal"), "the outlined target")} would
        wall off ${ring("the ringed one")}
      `,
      answers: say`Fill that one first`,
      move: push(name<never>("way")),
    },
    clearsWay: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      marks: { outline: ["victim"] },
      look: say`
        ${ring("this barrel")} keeps ${outline(marked("victim"), "the outlined barrel")}
        from reaching a target
      `,
      move: say`push it ${name<never>("way")}`,
      effect: say`that opens a way`,
    },
    runFirst: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      look: say`A run of pushes puts ${ring("this barrel")} on a target`,
      move: say`push it ${name<never>("way")}`,
    },
    runNext: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: push(name<never>("way")),
    },
    runLast: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: push(name<never>("way")),
      effect: say`that puts it on a target`,
    },
    onTarget: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: push(name<never>("way")),
      effect: say`that puts it on a target`,
    },
    freesYou: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      look: say`Barrels box you in`,
      move: push(name<never>("way")),
      effect: say`that lets you out`,
    },
    plain: {
      ring: "push",
      terms: { way: ["left", "up", "right", "down"] },
      move: push(name<never>("way")),
    },
  },
  play: {
    gestures: {
      walk: { tap: "t", does: "walk there" },
      step: {
        keys: "b",
        toward: "t",
        otherwise: { move: "push", keys: "s", toward: "o" },
      },
      push: { drag: "o", behind: "s" },
    },
    draw: [
      { cells: "ground", painters: ["floor", "wall", "pit", "deepPit"] },
      { cells: "target", painters: ["floor", "target"] },
      { cells: "barrel", painters: ["floor", "barrel"], letters: "label" },
      { mover: "man", travel: "step", pushes: "push" },
    ],
    boards: ["10x12", "12x16", "16x20"],
    bounds: { shorter: { min: 4 }, dealt: { longer: { min: 5 }, area: { max: 1200 } } },
    hintMarks: {
      ring: "the push to make: the barrel, and the square it is pushed into.",
      outline:
        "a barrel stuck for good, which can never reach a target or never move again, or one the ringed barrel keeps from reaching a target (*the outlined barrel*); a target to leave empty until the ringed one is filled (*the outlined target*); or, as arrows from the ringed barrel, the ways it can be pushed and still finish (*the arrows*).",
      stripes:
        "another way to push the ringed barrel that would leave a barrel stuck for good (*the striped push*).",
    },
    noMistakes:
      "Sokoban has no single answer to check your pushes against, so Check & save asks what the hint asks: whether a barrel is already stuck for good.",
  },
  hint: {
    planner: {
      pushes: "push",
      pieces: "barrel",
      goals: "target",
      ground: { layer: "ground", walls: [1], fills: [2], sinks: [3] },
      budget: 100000,
      rivals: { allowance: 200000, proof: 20000 },
    },
    undo: {
      dead: say`
        no push can bring ${outline(
          marked("barrel"),
          "the outlined barrel",
          "the outlined barrels",
        )} to a target
      `,
      jammed: say`
        ${outline(
          marked("barrel"),
          "the outlined barrel",
          "the outlined barrels",
        )} can never move again
      `,
    },
    say: [
      {
        step: "trap",
        when: trap,
        ring: setOf(oName, tName),
        terms: { way: wayName, why: whyName, own: ownName },
        marks: { outline: { victim }, stripes: { push: rival } },
      },
      {
        step: "only",
        when: verdict.eq(only),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        relation: "judged",
      },
      {
        step: "onlyThese",
        when: verdict.eq(onlyThese),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { push: goods } },
        relation: "judged",
      },
      {
        step: "alsoThese",
        when: verdict.eq(alsoThese),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { push: goods } },
        relation: "judged",
      },
      {
        step: "fillFirst",
        when: shuts.size.gt(0),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { goal: shuts } },
      },
      {
        step: "clearsWay",
        when: blocked.size.gt(0),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        marks: { outline: { victim: blocked } },
      },
      {
        step: "onTarget",
        when: lands,
        ring: setOf(oName, tName),
        terms: { way: wayName },
      },
      {
        step: "freesYou",
        when: frees,
        ring: setOf(oName, tName),
        terms: { way: wayName },
      },
      {
        step: "runFirst",
        when: run.eq(firstName),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        relation: "judged",
      },
      {
        step: "runNext",
        when: run.eq(next),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        relation: "judged",
      },
      {
        step: "runLast",
        when: run.eq(lastName),
        ring: setOf(oName, tName),
        terms: { way: wayName },
        relation: "judged",
      },
      { step: "plain", ring: setOf(oName, tName), terms: { way: wayName } },
    ],
  },
  deal: { unplay: { move: "push", budget: 20000 } },
});
