import { ahead, at, beam, index, place, range, v } from "../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../language/game.ts";
import { controls, hintMarks } from "../../language/help.ts";
import { marked, outline, plural, ring, say, when } from "../../language/say.ts";
import {
  all,
  any,
  type Bool,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
  setOf,
  told,
} from "../../language/term.ts";

const w = parameter({ min: 2, max: 255 });
const h = parameter({ min: 2, max: 255 });
const minballs = parameter({ min: 1, max: 65024 });
const maxballs = parameter({ min: 1, max: 65024 });
const slots = name<SetOf<"slot">>("slots");
const hitDef = define(slots.size);
const laserClue: ClueKind<"slot"> = clue({
  at: "slot",
  value: range(0, hitDef),
  means: beam(its.at).eq(its.v),
  probed: {
    does: "fire a laser into the box from it",
    twins: { back: "R", none: "H" },
    says: {
      probe: {
        look: when(
          name<never>("any"),
          "the lasers fired so far settle no other square",
          "no laser is fired yet",
        ),
        move: say`fire ${ring("this laser")}`,
        effect: say`nothing settled yet decides where it goes`,
      },
      rules: {
        look: say`
          every laser's way is settled, and ${plural(
            name<never>("more"),
            "1 more ball hides",
            say`${name<never>("more")} more balls hide`,
          )} on squares no laser reaches
        `,
        move: say`put a ball on ${ring("this square")}`,
      },
      search: {
        look: say`
          no laser settles a square alone, but ${when(
            name<never>("others"),
            say`
              with balls on ${ring("this square")} and ${outline("the outlined ones")}
            `,
            say`with a ball on ${ring("this square")}`,
          )} every laser goes where it went
        `,
        move: say`put a ball on ${ring("this square")}`,
        effect: say`then every laser is explained`,
      },
      check: {
        move: say`press ${ring("the ringed button")}`,
        effect: say`the balls you have send every laser where it went`,
      },
    },
  },
});
const allCells = name<SetOf<"cell">>("cells");
const balls = define(allCells.count((c) => call<"num">("value", c).eq(1)));
const supposing = (ball: Bool) =>
  when(
    ball,
    say`with ${ring("this square")} empty`,
    say`with a ball on ${ring("this square")}`,
  );
const none = name<never>("none");

export default game({
  game: "blackbox",
  catalog: {
    name: "Black Box",
    description: "Ball-finding puzzle",
    objective: "Find the hidden balls in the box by bouncing laser beams off them.",
    collection: "original",
    family: "hidden",
  },
  help: {
    rules: `Balls are hidden in the box. Fire lasers in from its edge, and find the
balls from what each beam does. A beam goes straight across unless:

- it meets a ball head-on, which absorbs it: **H**;
- a ball diagonally ahead of it turns it 90 degrees away from the ball;
- it comes back out where it went in, or a ball beside its entry square
  would turn it before it enters: it is reflected, **R**.

Otherwise a number marks where it went in and where it came out.`,
    controls: `${controls}

A laser's result is **H** (it hit a ball head-on and stopped), **R** (it
came back out where it went in) or a number written at two squares: it went
in at one and came out at the other. Holding a fired laser's square, or
resting the keyboard's cursor on it, lights both. Its path through the box
is never drawn.

Every board has exactly one answer: once every laser is fired, only one
set of balls sends them all where they go. So **Check & save** can check
your marks against it, as it does in every other puzzle, and highlights a
ball on a square that holds none and a crossed square that holds a ball. A
game ID whose lasers allow more than one answer won't open.`,
    hints: `**Hint** reads only what your lasers have shown, never the hidden balls,
so it tells you nothing you could not work out yourself.

${hintMarks}

Its main tool is following a laser through the box. Start at a laser
you have fired and walk its path through the squares you already know,
up to the first square you know nothing about. Ask what that square
could hold: if a ball there would send the laser somewhere it did not
go, the square must be empty, and if leaving it empty would, it must
hold a ball. A laser that came out at a numbered square can be followed
from either of its two numbers, since a path runs the same both ways.

The hint crosses out an empty square and puts a ball on a square that
must hold one, so each later step can build on what is on the board.
When nothing more can be settled, it asks you to fire a laser that the
squares settled so far do not decide.

Once no laser left to fire would tell more, it can happen that no single
laser settles another square, though all of them together do. The hint
then finds
balls that send every laser where it went by trying, and offers them as
one run of moves. A square no laser ever reaches is settled by the count
alone: when the box must hold more balls than the lasers account for,
every such square holds one, and the hint asks you to put them on.`,
    callouts: [
      rule(
        {
          for: from({})
            .let(() => ({ B: allCells.where((c) => call<"num">("value", c).eq(1)) }))
            .where(({ B }) => B.size.gt(0)),
        },
        ({ B }) => ({
          marks: { outline: { balls: B } },
          says: say`
            ${outline(marked("balls"), "the balls")} send every beam where its
            result says it went
          `,
        }),
      ),
      rule(
        { for: from({ k: clues(laserClue) }).where(({ k }) => v(k).eq(hitDef)) },
        ({ k }) => ({
          marks: { outline: { beam: setOf(at(k)) } },
          says: say`${outline(marked("beam"), "a beam marked H")} met a ball head-on`,
        }),
      ),
      rule(
        {
          for: from({ k: clues(laserClue) }).where(({ k }) =>
            v(k).eq(index(at(k), slots)),
          ),
        },
        ({ k }) => ({
          marks: { outline: { beam: setOf(at(k)) } },
          says: say`
            ${outline(marked("beam"), "a beam marked R")} was reflected back to
            where it went in
          `,
        }),
      ),
      rule(
        {
          for: from({ k: clues(laserClue) })
            .in(() => ({ j: clues(laserClue) }))
            .where(({ k, j }) => all(j.ne(k), v(k).eq(index(at(j), slots)))),
        },
        ({ k, j }) => ({
          marks: { outline: { ends: setOf(at(k), at(j)) } },
          says: say`
            ${outline(marked("ends"), "two equal numbers")} are where one beam
            went in and came out
          `,
        }),
      ),
    ],
  },
  produces: "shading",
  sizeLetters: ["w", "h"],
  sizes: { w, h, minballs, maxballs },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { hit: hitDef, balls },
  rules: { count: all(balls.ge(minballs), balls.le(maxballs)) },
  clues: { laser: laserClue },
  freedom: { kind: "query" },
  play: {
    values: {
      1: { does: "put a ball on it", key: "O", glyph: " O ", paint: "disc" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    check: { ready: "Press the button to check.", wrong: "Wrong! Guess again." },
    status: "Balls marked: {#1} / {balls}",
    boards: ["5x5m3M3", "6x8m3M6", "8x8m5M5", "8x10m4M10", "10x10m5M5"],
    default: "8x8m5M5",
    hintMarks: {
      ring: "what the step decides: the square to cross out or to put a ball on, the laser to fire, or the button that checks your answer.",
      outline: "what the step reasons from, such as the ends of a fired laser.",
    },
  },
  settings: {
    balls: {
      kind: "range",
      sizes: ["minballs", "maxballs"],
      letters: ["m", "M"],
      kw: "no-of-balls",
      name: "No. of balls",
      doc: "How many balls are hidden. Give a single number, or a range such as <code>3-6</code> for a number picked at random from that range, which you then have to find out as you play. There must be at least one ball, and fewer balls than squares.",
      min: 1,
      max: 65024,
      default: 5,
      words: "{n} ball{s}",
      under: "area",
    },
  },
  deal: {
    answer:
      "balls a square at random, each on a square that keeps the board one answer once every laser is fired",
    tier: "the one tier",
    sample: { pinned: { value: 1, from: "minballs", to: "maxballs" }, rest: 2 },
  },
  id: [{ held: "places" }],
  tiers: ["Normal"],
  names: { ray: "a laser's path" },
  techniques: [
    rule(
      {
        id: "ray",
        tier: "Normal",
        for: from({ k: clues(laserClue) })
          .let(({ k }) => ({ s: at(k) }))
          .let(({ s }) => ({ u: ahead(s) }))
          .where(({ u }) => u.ne(none))
          .in(() => ({ d: setOf<"num">(1, 2) }))
          .let(({ s, u, d }) => ({ r: beam(s, u, d) }))
          .where(({ s, r }) => all(r.ne(none), r.ne(laserClue.at(s)))),
      },
      ({ k, s, u, d, r }) => ({
        conclude: place(u, num(3).minus(d)),
        says: told(
          {
            ball: d.ne(1),
            pair: all(v(k).ne(hitDef), v(k).ne(index(at(k), slots))),
            hit: v(k).eq(hitDef),
            back: r.eq(index(s, slots)),
            stops: r.eq(hitDef),
          },
          ({ ball, pair, hit, back, stops }) => ({
            marks: {
              outline: {
                slot: from({ j: clues(laserClue) })
                  .where(({ j }) => any(j.eq(k), v(k).eq(index(at(j), slots))))
                  .set(({ j }) => at(j)),
              },
            },
            move: when(ball, "it must hold a ball", "it must be empty"),
            wordings: [
              {
                when: pair,
                look: say`
                  ${outline(marked("slot"), "these two ends")} are one laser's, but ${supposing(ball)}
                  no laser could join them
                `,
              },
              {
                when: hit,
                look: say`
                  ${outline(marked("slot"), "the laser marked H")} hit a ball, but ${supposing(ball)}
                  it would ${when(back, "come straight back", "leave the box")}
                `,
              },
              {
                look: say`
                  ${outline(marked("slot"), "the laser marked R")} came straight back,
                  but ${supposing(ball)} it would ${when(stops, "stop dead", "come out elsewhere")}
                `,
              },
            ],
          }),
        ),
      }),
    ),
  ],
});
