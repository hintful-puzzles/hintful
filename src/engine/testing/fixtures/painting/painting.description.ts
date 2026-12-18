import { cells, known, place, range } from "../../../../language/builtins.ts";
import { clue, define, game, its, parameter } from "../../../../language/game.ts";
import { ring, say, stripes } from "../../../../language/say.ts";
import {
  all,
  call,
  from,
  name,
  not,
  rule,
  type SetOf,
  type Term,
} from "../../../../language/term.ts";

const w = parameter({ min: 2 });
const h = parameter({ min: 2 });
const countClue = clue({
  at: "line",
  value: range(0, cells(its.at).size),
  complete: true,
  means: cells(its.at)
    .count((c) => call<"num">("value", c).eq(1))
    .eq(its.v),
});
const open = define((L: Term<"line">) => cells(L).where((c) => not(known(c))));
const need = define((L: Term<"line">) =>
  countClue.at(L).minus(cells(L).count((c) => call<"num">("value", c).eq(1))),
);
const lines = name<SetOf<"line">>("lines");

export default game({
  game: "painting",
  produces: "shading",
  sizes: { w, h },
  space: { grid: { w, h }, units: [] },
  answer: { value: { sort: "cell", domain: range(1, 29) } },
  define: { open, need },
  clues: { count: countClue },
  freedom: { kind: "fill" },
  play: {
    values: {
      1: { does: "shade it", key: "S", glyph: "###", paint: "shade" },
      2: { does: "clear it", key: "C", glyph: " x ", paint: "clear" },
      3: { does: "put a block in it", key: "B", glyph: " 1 ", paint: "block" },
      4: { does: "put a disc in it", key: "D", glyph: " 0 ", paint: "disc" },
      5: { does: "put a bulb in it", key: "L", glyph: " L ", paint: "bulb" },
      6: { does: "ring it", key: "R", glyph: "( )", paint: "ring" },
      7: { does: "put a star in it", key: "A", glyph: " * ", paint: "star" },
      8: { does: "put a tent in it", key: "T", glyph: "//\\", paint: "tent" },
      9: { does: "grass it", key: "G", glyph: "   ", paint: "ground" },
      10: { does: "put a hull in it", key: "H", glyph: " # ", paint: "hull" },
      11: { does: "flood it", key: "W", glyph: " ~ ", paint: "sea" },
      12: { does: "run a line across it", key: "E", glyph: " - ", paint: "across" },
      13: { does: "run a line down it", key: "V", glyph: " | ", paint: "down" },
      16: { does: "put a ghost in it", key: "K", glyph: " G ", paint: "ghost" },
      17: { does: "put a vampire in it", key: "M", glyph: " V ", paint: "vampire" },
      18: { does: "put a zombie in it", key: "Z", glyph: " Z ", paint: "zombie" },
      21: { does: "point it up", key: "U", glyph: " ^ ", paint: "arrowUp" },
      22: { does: "point it down", key: "N", glyph: " v ", paint: "arrowDown" },
      23: { does: "point it left", key: "I", glyph: " < ", paint: "arrowLeft" },
      24: { does: "point it right", key: "J", glyph: " > ", paint: "arrowRight" },
      26: { does: "color it pink", key: "P", glyph: " p ", paint: "pink" },
      27: { does: "color it yellow", key: "Y", glyph: " y ", paint: "yellow" },
      28: { does: "color it teal", key: "Q", glyph: " q ", paint: "teal" },
      29: { does: "color it violet", key: "F", glyph: " f ", paint: "violet" },
    },
    given: {
      14: { glyph: " T ", paint: "tree" },
      15: { glyph: "###", paint: "wall" },
      19: { glyph: " \\ ", paint: "fall" },
      20: { glyph: " / ", paint: "rise" },
      25: { glyph: " O ", paint: "goal" },
    },
    primary: 1,
    secondary: 2,
    straight: true,
    boards: ["4x4"],
    hintMarks: {
      ring: "the squares the step decides.",
      stripes: "the line the step is about.",
    },
  },
  deal: {
    answer: "a fifth of the squares shaded, at random",
    count: "every row's and column's count",
    tier: "the one tier",
    sample: { scatter: { value: 1, share: 0.2 }, rest: 2 },
  },
  tiers: ["Easy"],
  names: { lineFull: "a line needing every open square" },
  techniques: [
    rule(
      {
        id: "lineFull",
        tier: "Easy",
        for: from({ L: lines })
          .let(({ L }) => ({ O: open(L) }))
          .where(({ L, O }) => all(O.size.gt(0), need(L).eq(O.size))),
      },
      ({ L, O }) => ({
        conclude: O.every((c) => place(c, 1)),
        says: {
          marks: { stripes: cells(L), reads: cells(L) },
          look: say`
            ${stripes(say`this ${name<never>("unit")}`)} still needs every open
            square
          `,
          move: say`
            ${ring("its open square", "its open squares")} must be ${name<never>("shaded")}
          `,
        },
      }),
    ),
  ],
});
