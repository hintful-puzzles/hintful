import { ahead, at, beam, place, range } from "../../../../language/builtins.ts";
import {
  type ClueKind,
  clue,
  clues,
  define,
  game,
  its,
  parameter,
} from "../../../../language/game.ts";
import { marked, outline, plural, ring, say, when } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  num,
  rule,
  type SetOf,
  setOf,
} from "../../../../language/term.ts";

const w = parameter({ min: 2, max: 9 });
const h = parameter({ min: 2, max: 9 });
const fewest = parameter({ min: 1, max: 80 });
const most = parameter({ min: 1, max: 80 });
const slots = name<SetOf<"slot">>("slots");
const hit = define(slots.size);
const beamedClue: ClueKind<"slot"> = clue({
  at: "slot",
  value: range(0, hit),
  means: beam(its.at).eq(its.v),
  probed: {
    does: "send a beam into the box from it",
    twins: { back: "R", none: "H" },
    says: {
      probe: {
        look: when(
          name<never>("any"),
          "the beams sent so far settle no other square",
          "no beam is sent yet",
        ),
        move: say`send one in from ${ring("this slot")}`,
        effect: say`nothing settled yet decides where it goes`,
      },
      rules: {
        look: say`
          every beam's way is settled, and ${plural(
            name<never>("more"),
            "1 more stone hides",
            say`${name<never>("more")} more stones hide`,
          )} on squares no beam reaches
        `,
        move: say`put a stone on ${ring("this square")}`,
      },
      search: {
        look: say`
          no beam settles a square alone, but ${when(
            name<never>("others"),
            say`
              with stones on ${ring("this square")} and ${outline("the outlined ones")}
            `,
            say`with a stone on ${ring("this square")}`,
          )} every beam goes where it went
        `,
        move: say`put a stone on ${ring("this square")}`,
        effect: say`then every beam is explained`,
      },
      check: {
        move: say`press ${ring("the ringed button")}`,
        effect: say`the stones you have send every beam where it went`,
      },
    },
  },
});
const allCells = name<SetOf<"cell">>("cells");
const stones = define(allCells.count((c) => call<"num">("value", c).eq(1)));
const none = name<never>("none");

export default game({
  game: "sounding",
  produces: "shading",
  sizes: { w, h, fewest, most },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 2) } },
  define: { hit, stones },
  rules: { count: all(stones.ge(fewest), stones.le(most)) },
  clues: { beamed: beamedClue },
  freedom: { kind: "query" },
  play: {
    values: {
      1: { does: "put a stone", key: "S", glyph: "###", paint: "shade" },
      2: { does: "cross it out", key: "X", glyph: " x ", paint: "cross" },
    },
    primary: 1,
    secondary: 2,
    blank: 2,
    check: { ready: "Press the button to check.", wrong: "Wrong! Guess again." },
    status: "Stones: {#1} / {stones}",
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      outline: "the beam the step follows.",
    },
  },
  sizeLetters: ["w", "h"],
  settings: {
    stones: {
      kind: "range",
      sizes: ["fewest", "most"],
      letters: ["m", "M"],
      kw: "no-of-stones",
      name: "No. of stones",
      doc: "How many stones the box holds, as one number or a range `3-5`.",
      min: 1,
      max: 80,
      default: 4,
      words: "{n} stone{s}",
      under: "area",
    },
  },
  deal: {
    answer:
      "stones a square at random, each on a square that keeps the board one answer once every beam is sent",
    tier: "the one tier",
    sample: { pinned: { value: 1, from: "fewest", to: "most" }, rest: 2 },
  },
  id: [{ held: "places" }],
  tiers: ["Easy"],
  names: { ray: "a beam's path" },
  techniques: [
    rule(
      {
        id: "ray",
        tier: "Easy",
        for: from({ k: clues(beamedClue) })
          .let(({ k }) => ({ s: at(k) }))
          .let(({ s }) => ({ u: ahead(s) }))
          .where(({ u }) => u.ne(none))
          .in(() => ({ d: setOf<"num">(1, 2) }))
          .let(({ s, u, d }) => ({ r: beam(s, u, d) }))
          .where(({ s, r }) => all(r.ne(none), r.ne(beamedClue.at(s)))),
      },
      ({ k, u, d }) => ({
        conclude: place(u, num(3).minus(d)),
        says: {
          marks: { outline: { slot: setOf(at(k)) } },
          look: say`
            ${outline(marked("slot"), "this beam")} rules out one thing ${ring("this square")}
            could hold
          `,
          move: say`it must hold the other`,
        },
      }),
    ),
  ],
});
