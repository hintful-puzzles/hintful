/**
 * Two unrelated things a game draws are not one color and one shape
 * (`engine-colors` § "Two unrelated marks are not one color and one shape").
 *
 * Path's walls were ink bars beside its ink lines, and read as lines reaching
 * no number (owner, 2026-10-23). The marks are read off each game's own frames
 * (`mark-collisions.ts`), so a game joins by being registered, and a fixture
 * by dealing (`testing/fixture-games.ts`).
 *
 * {@link DECLARED} is a ledger, one entry per meaning with its reason: slots
 * that are one meaning, or that the player tells apart by something the stroke
 * alone does not show. It is the guard's tolerance of a look-alike judged and
 * accepted. Every collision on the boards read must be declared, or be one
 * every fill board has ({@link onEveryFillBoard}), and an entry none of whose
 * pairs collides on any of them fails, so it cannot outlive its reason.
 */
import { describe, expect, it } from "vitest";
import "../generated/games.ts";
import {
  COL_BLACK as CARDS_COL_BLACK,
  COL_TEXT as CARDS_COL_TEXT,
  COL_WHITE as CARDS_COL_WHITE,
} from "../engine/fill/cards/draw.ts";
import type { FillPlay } from "../engine/fill/play.ts";
import { COL_INK, fillPalette, fillSlots } from "../engine/fill/render/palette.ts";
import { TILING_COL_PICTURES } from "../engine/fill/tiling/draw.ts";
import { CHAIN_COLORS } from "../engine/mechanics/line-chains.ts";
import {
  COL_EDGE,
  MOST_ROPES,
  COL_SYMBOL as ROPE_SYMBOL,
} from "../engine/position/hooked-ropes/draw.ts";
import { COL_RIM } from "../engine/position/movers-draw.ts";
import { POINTS_COL_LINE, POINTS_COL_OUTLINE } from "../engine/position/points-draw.ts";
import { COL_SYMBOL } from "../engine/position/tubes-balls.ts";
import { FIXTURE_GAMES } from "../engine/testing/fixture-games.ts";
import type { AnyGame } from "../engine/testing/input-probe.ts";
import type { DrawOp } from "../engine/testing/recording-drawing.ts";
import { FIRST_SHARE, ofThisShare } from "../engine/testing/sweep-share.ts";
import * as chaining from "../generated/engine/testing/fixtures/chaining/chaining.compiled.ts";
import * as framing from "../generated/engine/testing/fixtures/framing/framing.compiled.ts";
import * as matching from "../generated/engine/testing/fixtures/matching/matching.compiled.ts";
import * as numbering from "../generated/engine/testing/fixtures/numbering/numbering.compiled.ts";
import * as tallying from "../generated/engine/testing/fixtures/tallying/tallying.compiled.ts";
import * as boats from "../generated/games/boats/boats.compiled.ts";
import * as galaxies from "../generated/games/galaxies/galaxies.compiled.ts";
import * as path from "../generated/games/path/path.compiled.ts";
import * as rect from "../generated/games/rect/rect.compiled.ts";
import * as rome from "../generated/games/rome/rome.compiled.ts";
import * as wordtrail from "../generated/games/wordtrail/wordtrail.compiled.ts";
import { puzzleIds } from "./main/catalog.ts";
import {
  alike,
  frameMarks,
  type MarkCensus,
  markCollisions,
} from "./testing/mark-collisions.ts";

/**
 * A declaration names slots by what they mean: any slot of `among` drawn as
 * one mark in one color with any other of `among`, or with any of `against`
 * when it is given. A family of slots, a color's text for each of a game's
 * colors, is declared once, so which of its members collide may move with
 * the boards dealt and the ledger does not.
 */
interface Declared {
  among: readonly number[];
  against?: readonly number[];
  why: string;
}

/** Every pair a declaration covers. */
const pairsOf = ({ among, against }: Declared): string[] =>
  (against ?? among).flatMap((b) =>
    among.filter((a) => a !== b).map((a) => key([a, b])),
  );

const NUMBER_ON_A_PIECE =
  "one number, in ink on an open cell and in white on a dark piece; the dark scheme lightens both";

/** The `n` slots from `first` on, one for each of a game's colors. */
const family = (first: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => first + i);

/** Ball Sort's square, diamond, plus and cross, each a four-cornered polygon to
 * the reading, are four colors' symbols. */
const BALL_SYMBOLS: Declared = {
  among: family(COL_SYMBOL + 2, 4),
  why: "two colors' symbols, each on a ball or a string's tie of its own color, a square apart from a diamond by its corners and a plus from a cross by its angle",
};

/** The marked mover's symbol, on it and on its goal. */
const GOAL_SYMBOL: Declared = {
  among: [COL_SYMBOL],
  against: [COL_RIM],
  why: "one symbol, on the marked mover and in the frame of the square it is bound for, which it says is its own",
};

/** A rope's symbol, in the corners of its sockets' plates and on its pegs, and
 * the bolts of a fixed peg. */
const ROPE_SYMBOLS: Declared = {
  among: [COL_EDGE, ...family(ROPE_SYMBOL, MOST_ROPES)],
  why: "the ropes' symbols, one a rope and told apart by shape, on a peg or a plate of the rope's color; and the bolts at the corners of a square peg, alike on every one",
};

const countBesideWaves = (play: FillPlay): Declared => ({
  among: [COL_INK],
  against: [fillSlots(play).painted.get("sea")?.slot[1] ?? -1],
  why: "a count beside the grid and the waves of a square the puzzle gave as water: a digit outside the grid, a tilde inside it",
});

const numberOnAPiece = (play: FillPlay, onEdges = false): Declared => ({
  among: [COL_INK],
  against: [fillSlots(play, onEdges).COL_NUMBER_LIGHT],
  why: NUMBER_ON_A_PIECE,
});

const frameBesideLine = (play: FillPlay): Declared => ({
  among: [COL_INK],
  against: [fillSlots(play, true).edgeByValue.get(1)?.slot[0] ?? -1],
  why: "a Patches frame's side beside the half of a line a square draws: the frame closes round a number inside its square, the line runs the grid's edge",
});

const numberOnALineDisc = (play: FillPlay): Declared => ({
  among: [
    COL_INK,
    ...family(
      fillPalette(play, { numbered: true, walled: false, onEdges: true })
        .COL_CHAIN_TEXT,
      CHAIN_COLORS,
    ),
  ],
  why: "one number, in ink on an open disc or on a pale filled one, whose color says which pair it is",
});

/** The compiled module of every game and fixture, for those on the fill
 * board. */
const MODULES = import.meta.glob<{ play?: FillPlay; answerSort?: string }>(
  [
    "../generated/games/*/*.compiled.ts",
    "../generated/engine/testing/fixtures/*/*.compiled.ts",
  ],
  { eager: true },
);

/** What one meaning on every fill board, by its palette's own making, so no
 * game declares it. The fixtures that do are what fails if it stops
 * colliding. */
function onEveryFillBoard(id: string): Declared[] {
  const module = Object.entries(MODULES).find(([path]) =>
    path.endsWith(`/${id}.compiled.ts`),
  )?.[1];
  if (module?.play === undefined || module.answerSort === undefined) return [];
  return [numberOnAPiece(module.play, module.answerSort === "edge")];
}

/** A board of points draws its lines and its frame in ink. */
const lineBesideFrame = {
  among: [POINTS_COL_LINE],
  against: [POINTS_COL_OUTLINE],
  why: "a line beside the board's frame: a line ends at a point at each end",
};

const FLEECE_IN_ITS_RIM: Declared = {
  among: [TILING_COL_PICTURES],
  against: [TILING_COL_PICTURES + 3],
  why: "a sheep's white fleece inside its own ink rim, which is white too in the dark scheme",
};

/** A board of cards' labels, and the letters on its stones. */
const LABELS_BESIDE_STONES: Declared = {
  among: [CARDS_COL_TEXT],
  against: [CARDS_COL_BLACK, CARDS_COL_WHITE],
  why: "a card's number or what a letter rests on, beside the letters on stones: a stone's letter is always inside its stone",
};

const DECLARED: Record<string, Declared[]> = {
  backstop: [GOAL_SYMBOL],
  ballsort: [BALL_SYMBOLS],
  boats: [countBesideWaves(boats.play)],
  galaxies: [
    {
      among: [COL_INK],
      against: [fillSlots(galaxies.play, true).edgeByValue.get(1)?.slot[0] ?? -1],
      why: "an arrow's shaft beside the half of a line a square draws: the arrow has a head and sits inside a square, the line on its edge",
    },
  ],
  knots: [ROPE_SYMBOLS],
  suppose: [LABELS_BESIDE_STONES],
  supposing: [LABELS_BESIDE_STONES],
  path: [numberOnALineDisc(path.play)],
  rect: [frameBesideLine(rect.play)],
  penning: [FLEECE_IN_ITS_RIM],
  sheepfold: [FLEECE_IN_ITS_RIM],
  // A picture board with no numerals, its areas walled.
  rome: [
    {
      among: [fillSlots(rome.play).painted.get("arrowUp")?.slot[1] ?? -1],
      against: [
        fillPalette(rome.play, { numbered: false, walled: true, onEdges: false })
          .COL_WALL,
      ],
      why: "a given arrow's shaft beside an area's wall: the arrow has a head and sits inside a square, the wall on its edge",
    },
  ],
  untangle: [lineBesideFrame],
  // A word's color pale enough in the light scheme that its letters take ink,
  // as an open letter's does.
  wordtrail: [
    {
      ...numberOnALineDisc(wordtrail.play),
      why: "one letter, in ink on an open disc or on a word's colored disc, which says what word it is in",
    },
  ],
  // The fixtures, each drawing what the game it is cut from draws.
  webbing: [lineBesideFrame],
  chaining: [numberOnALineDisc(chaining.play)],
  framing: [frameBesideLine(framing.play)],
  numbering: [numberOnAPiece(numbering.play)],
  matching: [numberOnAPiece(matching.play, true)],
  hanging: [BALL_SYMBOLS],
  stopping: [GOAL_SYMBOL],
  reaching: [BALL_SYMBOLS],
  tallying: [countBesideWaves(tallying.play)],
  tubing: [BALL_SYMBOLS],
};

/** Every game and fixture read, by id: a game by its id, a fixture, which is
 * registered nowhere, by itself. */
const SUBJECTS = new Map<string, string | AnyGame>([
  ...puzzleIds.map((id) => [id, id] as const),
  ...FIXTURE_GAMES,
]);

function key([a, b]: readonly [number, number]): string {
  return `${Math.min(a, b)}:${Math.max(a, b)}`;
}

describe("a mark's shape is read off the ops", () => {
  const line = (x2: number, y2: number, thickness: number, color = 1): DrawOp => ({
    op: "line",
    x1: 0,
    y1: 0,
    x2,
    y2,
    thickness,
    color,
    rgb: "",
  });
  const rect = (x: number, y: number, w: number, h: number, color = 1): DrawOp => ({
    op: "rect",
    x,
    y,
    w,
    h,
    color,
    rgb: "",
  });
  const circle = (r: number, fill: number, outline: number): DrawOp => ({
    op: "circle",
    cx: 10,
    cy: 10,
    r,
    fill,
    fillRgb: "",
    outline,
    outlineRgb: "",
  });
  const kinds = (ops: DrawOp[]): string[] =>
    frameMarks(ops, 32).map((m) => `${m.kind} ${m.slot} ${m.size}`);

  it("a line and a long rect are bars, a slanted line a slash", () => {
    expect(kinds([line(32, 0, 4)])).toEqual(["bar 1 4"]);
    expect(kinds([rect(0, 0, 32, 3)])).toEqual(["bar 1 3"]);
    expect(kinds([line(10, 10, 2)])).toEqual(["slash 1 2"]);
  });

  it("a rect is a fill across most of a tile, a block below that", () => {
    expect(kinds([rect(0, 0, 30, 30)])).toEqual(["fill 1 30"]);
    expect(kinds([rect(0, 0, 8, 8)])).toEqual(["block 1 8"]);
  });

  it("a circle is a disc, and a ring when hollowed or unfilled", () => {
    expect(kinds([circle(6, 2, 2)])).toEqual(["disc 2 6"]);
    expect(kinds([circle(6, -1, 3)])).toEqual(["ring 3 6"]);
    expect(kinds([circle(6, 2, 2), circle(4, 0, 0)]).sort()).toEqual([
      "disc 0 4",
      "ring 2 6",
    ]);
  });

  it("text is text", () => {
    const text: DrawOp = {
      op: "text",
      x: 0,
      y: 0,
      text: "5",
      align: "center",
      baseline: "mathematical",
      fontType: "variable",
      size: 16,
      color: 4,
      rgb: "",
    };
    expect(kinds([text])).toEqual(["text 4 16"]);
  });

  it("a rim is no mark of its own", () => {
    // An outline in another slot from the fill.
    expect(kinds([circle(6, 2, 3)])).toEqual(["disc 2 6"]);
    // A line edged by a wider one beneath it.
    expect(kinds([line(32, 0, 7, 8), line(32, 0, 5, 4)])).toEqual(["bar 4 5"]);
    // A rect edged by a slightly larger one beneath it.
    expect(kinds([rect(0, 0, 7, 29, 1), rect(1, 1, 5, 27, 6)])).toEqual(["bar 6 5"]);
  });

  it("ink text beside an ink grid line is not one mark", () => {
    const grid = frameMarks([line(32, 0, 1)], 32);
    const digit = frameMarks(
      [
        {
          op: "text",
          x: 16,
          y: 16,
          text: "1",
          align: "center",
          baseline: "mathematical",
          fontType: "variable",
          size: 1,
          color: 1,
          rgb: "",
        },
      ],
      32,
    );
    expect(alike(grid, digit)).toBeNull();
  });
});

const censuses = new Map<string, MarkCensus>();
function censusOf(id: string): MarkCensus {
  const census = censuses.get(id) ?? markCollisions(SUBJECTS.get(id) ?? id);
  censuses.set(id, census);
  return census;
}

describe("no two unrelated marks are one color and one shape", () => {
  for (const id of ofThisShare([...SUBJECTS.keys()])) {
    it(`${id}: every collision is declared, and every declaration collides`, () => {
      const census = censusOf(id);
      // Frames that painted next to nothing would pass everything below.
      expect(census.marks.size).toBeGreaterThanOrEqual(3);
      const declarations = DECLARED[id] ?? [];
      const covered = new Set(
        [...declarations, ...onEveryFillBoard(id)].flatMap(pairsOf),
      );
      const undeclared = census.collisions
        .filter((c) => !covered.has(key([c.a, c.b])))
        .map(
          ({ a, b, marks: [p, q], scheme }) =>
            `slots ${a} and ${b}: ${p.kind} ${p.size}x${p.length} and ${q.size}x${q.length}, one color in ${scheme}`,
        );
      const found = new Set(census.collisions.map((c) => key([c.a, c.b])));
      const stale = declarations
        .filter((d) => !pairsOf(d).some((p) => found.has(p)))
        .map((d) => d.why);
      const boards = census.boards.map((b) => b.id).join(", ");
      expect(
        undeclared,
        `${id}: slots drawn as one mark in one color, on ${boards}, and not in ` +
          `DECLARED.${id} (src/puzzle/mark-collisions.test.ts). Tell the marks ` +
          "apart, or declare the pair, or the family of slots it is one of, " +
          "with why it may look the same.",
      ).toEqual([]);
      expect(
        stale,
        `${id}: declarations in DECLARED.${id} (src/puzzle/mark-collisions.test.ts) ` +
          `that no board of ${boards} collides on; remove each one.`,
      ).toEqual([]);
    });
  }

  if (FIRST_SHARE)
    it("names only games that exist, and gives every entry a reason", () => {
      for (const [id, entries] of Object.entries(DECLARED)) {
        expect([...SUBJECTS.keys()]).toContain(id);
        for (const d of entries) expect(d.why.length).toBeGreaterThan(20);
      }
    });
});
