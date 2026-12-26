/**
 * The slots of a fill board's palette past its own and its painters': what
 * the player puts on the board, and the pieces and the scores, each placed
 * only where the board has what it colors.
 */

import {
  BLUE,
  BLUE_BOLD,
  FREE,
  GRAY,
  GREEN,
  RED,
  RED_BOLD,
  REGION_FILLS,
  REGION_LINES,
  SHAPE_FILLS,
  TEAL,
} from "../../color/colors.ts";
import { INK } from "../../color/palette.ts";
import type { Color } from "../../contract/types.ts";
import { CHAIN_COLORS } from "../../mechanics/line-chains.ts";
import { type FillPlay, lights } from "../play.ts";

/** The fills a dealt partition's parts take: the region palette's first four,
 * as Star Battle's. */
export const REGION_SURFACES = REGION_FILLS.slice(0, 4);

/** The inks of the numbers on a board opened a square at a time, from 1:
 * upstream mines.c's, and by now what a player expects each number to look
 * like. */
export const COUNT_INKS: readonly Color[] = [
  BLUE,
  GREEN,
  RED,
  BLUE_BOLD,
  RED_BOLD,
  TEAL,
  INK,
  GRAY,
];

/** What a whole piece wears in place of the shaded color, by its shape's place in
 * the letters of `play.pieces`: strong enough to read as shaded, and none near
 * that color, a mistake's red or the hint's blues. */
export const PIECE_FILLS: readonly Color[] = [0, 2, 4, 8, 6].map((k) => FREE[k]);

/** Whether the board draws in pencil what is no value's note: a mark, or the
 * outline of a shape held over it. */
const pencils = (play: FillPlay): boolean =>
  play.tie !== undefined || play.shapes !== undefined || play.pieces !== undefined;

/** The slots of what the player puts on the board, from `COL_WASH`: the
 * selection, typed entries and notes, the done gray, the sites' washes, the
 * highlights, the strikes and the finished shade; with the flags that place
 * them. */
export function markSlots(play: FillPlay, COL_WASH: number, cornered: boolean) {
  /** On a board of numbers (`play.numbers`), the selected cell's wash and a
   * number the player typed, after the wash's slot where the board has one. */
  const typed = play.numbers !== undefined;
  /** The cursor is a wash on the cell's surface and not corners: on a board
   * of numbers, whose selection it is, and where clues on the cells' corners
   * would hide them. */
  const washesCursor = typed || cornered;
  const COL_HIGHLIGHT = play.wash !== undefined ? COL_WASH + 1 : COL_WASH;
  const COL_ENTRY = COL_HIGHLIGHT + 1;
  /** On a board that keeps notes (`play.notes`), ties (`play.tie`) or
   * penciled letters (`play.shapes`), their
   * pencil and the pencil-mode indicator's body. */
  const notes = play.notes === true;
  const penciled = pencils(play);
  // A board of no numbers fills neither slot before these, so its pencil
  // takes the first of them that is free.
  const COL_PENCIL = typed ? COL_ENTRY + 1 : washesCursor ? COL_ENTRY : COL_HIGHLIGHT;
  const COL_PENCIL_BODY = COL_PENCIL + 1;
  /** Where the player marks clues done (`play.done`, a board of numbers'),
   * a done clue's gray, after the notes' slots where the board keeps them;
   * a row of counts grays a value all placed in it too, and a list a record
   * it strikes, and a band a value placed. */
  const marksDone =
    Object.keys(play.done ?? {}).length > 0 ||
    Object.keys(play.counts ?? {}).length > 0 ||
    play.list !== undefined ||
    play.band === true;
  const COL_DONE = notes ? COL_PENCIL_BODY + 1 : COL_ENTRY + 1;
  /** Where typing goes along the list's sites (`play.along`), the washes of
   * the row's site and the column's through the selection, the ink on
   * them, and a held record's values previewed, after the done gray. */
  const along = play.along !== undefined;
  const COL_ALONG_ROW = COL_DONE + 1;
  const COL_ALONG_COLUMN = COL_DONE + 2;
  const COL_ALONG_INK = COL_DONE + 3;
  const COL_PREVIEW = COL_DONE + 4;
  /** Each of the player's highlights (`play.highlights`), in their order,
   * after every slot above the board uses. */
  const COL_HIGHLIGHT_PAINT = !typed
    ? penciled
      ? COL_PENCIL_BODY + 1
      : washesCursor
        ? COL_ENTRY
        : COL_HIGHLIGHT
    : along
      ? COL_PREVIEW + 1
      : marksDone
        ? COL_DONE + 1
        : COL_DONE;
  /** A struck part's glyph (`play.click.strike`), past the highlights and
   * the band's spotlight. */
  const struck = typeof play.click === "object" && play.click.strike !== undefined;
  const COL_STRIKE =
    COL_HIGHLIGHT_PAINT +
    (play.highlights?.length ?? 0) +
    (play.band === true || lights(play) ? 1 : 0);
  /** On a board that keeps notes, the ink a hint strikes one in
   * (`HINT_STRIKE`), past the struck part's glyph where the board has one. */
  const COL_HINT_STRIKE = struck ? COL_STRIKE + 1 : COL_STRIKE;
  /** A finished region's surface (`play.closed`), past the hint's strike
   * where the board keeps notes. */
  const COL_FINISHED = notes ? COL_HINT_STRIKE + 1 : COL_HINT_STRIKE;
  return {
    typed,
    washesCursor,
    COL_HIGHLIGHT,
    COL_ENTRY,
    notes,
    penciled,
    COL_PENCIL,
    COL_PENCIL_BODY,
    marksDone,
    COL_DONE,
    along,
    COL_ALONG_ROW,
    COL_ALONG_COLUMN,
    COL_ALONG_INK,
    COL_PREVIEW,
    COL_HIGHLIGHT_PAINT,
    struck,
    COL_STRIKE,
    COL_HINT_STRIKE,
    COL_FINISHED,
  };
}

/** The fills a board's regions take their colors from: a colored clue's
 * (`play.colored`), a shape's (`play.shapes`, `play.pieces`), or none. */
export const tintFills = (play: FillPlay): readonly Color[] =>
  play.pieces !== undefined
    ? PIECE_FILLS
    : play.shapes !== undefined
      ? SHAPE_FILLS
      : play.colored !== undefined
        ? REGION_SURFACES
        : [];

/** The slots of the pieces and the scores, from `COL_FINISHED`: the tints,
 * the drag, the picks, strokes, stones, chains, squares, the probe's and
 * the check's, and a score's pegs; with the flags that place them. */
export function pieceSlots(
  play: FillPlay,
  COL_FINISHED: number,
  centered: boolean,
  darkSquares: boolean,
  trap: string | null,
) {
  /** The colored clues' fills (`play.colored`), or the shapes'
   * (`play.shapes`), past the finished shade. */
  const COL_TINT =
    COL_FINISHED + (play.closed === true || play.finished === true ? 1 : 0);
  /** The claims' line colors (`play.claims`), past the fills. */
  const COL_TINT_LINE = COL_TINT + tintFills(play).length;
  /** The aim drag's color, on a board whose arrows aim at clues at centers,
   * past the slots above it uses. */
  const colored = COL_TINT_LINE > COL_TINT;
  const aiming = centered && play.links !== undefined;
  const COL_DRAG =
    colored && play.claims !== undefined
      ? COL_TINT_LINE + REGION_LINES.length
      : colored
        ? COL_TINT_LINE
        : COL_TINT;
  /** A finished region holding a dark clue at a center (Galaxies' black
   * dot), past the drag's color. */
  const COL_DARK_FINISHED = COL_DRAG + 1;
  /** The two picks' numbers (`play.picks`), past the slots above it uses. */
  const COL_PICK =
    centered && play.closed === true
      ? COL_DARK_FINISHED + 1
      : aiming
        ? COL_DRAG + 1
        : COL_DRAG;
  /** A board of drawn lines picks no number, so its stroke's colors are
   * where the picks' would be. */
  const COL_STROKE = COL_PICK;
  /** The stones' two colors (`play.stones`), past the stroke's or the
   * picks' where the board has either. */
  const COL_STONE =
    COL_PICK + (play.trace === undefined && play.picks === undefined ? 0 : 2);
  /** Whether pieces of line take colors: by their numbers, or by the boxes
   * they fill. */
  const chained = play.trace?.numbered !== undefined || play.boxes !== undefined;
  /** The pieces of line's colors, past the stones'. */
  const COL_CHAIN = COL_STONE + (play.stones === undefined ? 0 : 2);
  const COL_CHAIN_TEXT = COL_CHAIN + CHAIN_COLORS;
  const COL_CHAIN_EDGE = COL_CHAIN_TEXT + CHAIN_COLORS;
  /** The squares' marks' colors, past the chains' where the board has them. */
  const COL_SQUARE = chained ? COL_CHAIN_EDGE + 1 : COL_CHAIN;
  /** A dark square's fill, past the squares' marks': a slot of its own, since
   * the walls' is another's on a board with none. */
  const COL_DARK = play.squares !== undefined ? COL_SQUARE + 2 : COL_SQUARE;
  /** The wash of a lit slot (`probe.ts`), past the dark squares' fill. */
  const COL_LIT = darkSquares ? COL_DARK + 1 : COL_DARK;
  /** The check's button, past the lit slots' wash: a checked board probes. */
  const COL_CHECK = COL_LIT + 1;
  /** A broken square's surface and the numbers' inks, on a board opened a
   * square at a time, past the button's color where the board has one. */
  const COL_BROKEN = play.check !== undefined ? COL_CHECK + 1 : COL_CHECK;
  const COL_COUNT = COL_BROKEN + 1;
  /** A score's two pegs (`play.pegs`), past the numbers' inks where the board
   * has them. */
  const COL_SCORE = trap === null ? COL_BROKEN : COL_COUNT + COUNT_INKS.length;
  return {
    COL_TINT,
    COL_TINT_LINE,
    colored,
    aiming,
    COL_DRAG,
    COL_DARK_FINISHED,
    COL_PICK,
    COL_STROKE,
    COL_STONE,
    chained,
    COL_CHAIN,
    COL_CHAIN_TEXT,
    COL_CHAIN_EDGE,
    COL_SQUARE,
    COL_DARK,
    COL_LIT,
    COL_CHECK,
    COL_BROKEN,
    COL_COUNT,
    COL_SCORE,
  };
}
