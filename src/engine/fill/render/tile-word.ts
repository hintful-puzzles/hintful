/**
 * The four words a fill board's tile is keyed by, each bit at a fixed
 * position: a layer's bits are allocated here, never at run time, so a
 * change to what a tile shows is a change to this file's shape.
 */

import type { Rect, WinTone } from "../../contract/types.ts";
import type { Breach } from "./layers/breaches.ts";
import type { ShownClue } from "./layers/numbers.ts";

// --- the tile's word: the value in the low byte, the layers above ----------
/** The cell was dealt its value: an undecided cell's surface is lifted under
 * it. */
export const FIXED = 1 << 8;
/** A rule breaks at the cell: its piece is drawn in error. */
export const ERR_AT = 1 << 9;
/** Two cells break a rule together across a side or a corner: one bit each,
 * clockwise from the top left corner. */
export const DIAMOND_SHIFT = 10;
export const MISTAKE = 1 << 18;
export const CURSOR = 1 << 19;
/** `L` has armed a link from the cursor's cell; or on a board whose pieces
 * point, Enter or Space armed it for an arrow key (`FillUi.armed`). */
export const ARMED = 1 << 20;
export const TONE_SHIFT = 21;
/** The win flash's tone, in the word's two bits of it. */
export const toneOf = (word: number): WinTone => ((word >> TONE_SHIFT) & 3) as WinTone;
/** The links from this cell, a bit a direction (up, right, down, left). */
export const LINK_SHIFT = 23;
/** The links from this cell found to be mistakes. */
export const BAD_LINK_SHIFT = 27;
/** The cell lies in a finished region (`play.closed`): its surface is the
 * finished region's. */
export const FINISHED = 1 << 31;

/** The value byte of a square opened that could not be
 * (`FillBoard.dead`), which the board's `trap` painter is placed at. */
export const TRAPPED = 0xff;

// --- the note word: a cell's notes, bit `v` a value's ----------------------
/** The selection on the cell takes notes: bit 0, which no value's note is. */
export const NOTES_MODE = 1;

// --- the hint's word -------------------------------------------------------
// The ring and outline sides (`MarkOutlines.packed`) in the low byte.
/** The cell lies on the line a step stripes. */
export const HINT_LINE = 1 << 8;
/** The link a step asks for from this cell, or on an answer on the edges the
 * edge it asks a value of on this side, a bit a direction: the ring round it
 * lies over the tile, which repaints when it moves. */
export const HINT_LINK_SHIFT = 9;
/** The sides of the outline of a number's cells a step reasons from, its
 * block, which lies inside the tile: each number's whole, so two that
 * overlap read as two blocks. */
export const BLOCK_SHIFT = 13;
/** The number on the cell is one a step reasons from: circled. */
export const HINT_NUMBER = 1 << 17;
/** On an answer on the edges, the sides whose edge a step reasons from, a bit
 * a direction: its line is drawn in the outline's color. */
export const HINT_SIDE_SHIFT = 18;
/** A clue at a center on the cell's corner, side or middle is one a step
 * reasons from: the halo round it lies over the tile. */
export const HINT_CENTER = 1 << 22;
/** The ring round the cell holds the piece the step asks there, of the two it
 * asks (`HintPass.askedPieces`): it lies over the tile. */
export const HINT_PRIMARY = 1 << 23;
export const HINT_SECONDARY = 1 << 24;
/** The cell is ringed round the arrow a step asks there, which lies over the
 * tile (`sites/aim-rings.ts`). A cell has one right clue to aim at, so the
 * arrow in the ring never changes while the ring stays. */
export const HINT_AIM = 1 << 25;

// --- the line word: a rule broken along a line -----------------------------
/** A run the rules forbid passes through the cell: a bar along it, which
 * reaches half a tile toward each of its ends, a bit a direction (up, right,
 * down, left). */
export const RUN_SHIFT = 0;
/** The cell's row, or its column, is one of two or more the rules forbid
 * together: a bar across the whole line. */
export const ACROSS_ROW = 1 << 4;
export const ACROSS_COLUMN = 1 << 5;
/** The number on the cell is done: its cells are all decided, and agree. */
export const NUMBER_DONE = 1 << 6;
/** The number on the cell is broken: its cells can no longer agree. */
export const NUMBER_BROKEN = 1 << 7;
/** The side of a joining piece its other half is on (`JOIN_*`, `piece.ts`). */
export const JOIN_SHIFT = 8;
/** The cell is washed (`play.wash`): its surface takes the wash. */
export const WASHED = 1 << 12;
/** The cell is washed and the preference leaves its secondary piece out. */
export const WASH_HIDES = 1 << 13;
/** The cell's piece covers its number (`play.covers`) and the preference shows
 * it: it is drawn smaller, the piece staying what the cell holds. */
export const NUMBER_UNDER = 1 << 14;
/** The cell's running piece runs on, which way the board does not yet say
 * (`JOINED_OPEN`). */
export const SHAPE_OPEN = 1 << 15;
/** The clue at a part drawn on the cell, its part's first, broken; and
 * marked done by the player. */
export const LABEL_BROKEN = 1 << 16;
export const LABEL_DONE = 1 << 17;
/** On a board drawn raised (`play.numbers.raised`) in 3D: the board is, and
 * the cell's value is raised. */
export const THREE_D = 1 << 18;
export const RAISED = 1 << 19;
/** On a board with an empty square (`play.numbers.empty`): the cell is in a
 * ball, the clue's where `BALL_GIVEN`, else the player's (its notes lack the
 * empty square); and its notes are every other value, which the ball says
 * and none is drawn. */
export const BALL = 1 << 20;
export const BALL_GIVEN = 1 << 21;
export const BALL_BARE = 1 << 22;
/** The sides of the cell an extra draws a wall along (`DrawnExtra.walls`), in
 * `regionWalls`' side bits. */
export const RULED_SHIFT = 23;
export const RULED_SIDES = 0xf << RULED_SHIFT;
/** On a board of numbers drawn as pictures (`play.numbers.pictures`), the
 * player's preference draws them so: the cell's value and notes are its
 * painters', not its glyphs. */
export const PICTURED = 1 << 27;
/** On a board typed along its list's sites (`play.along`), the cell lies on
 * a site washed going along a row, or a column: one through the selection,
 * or one a held record fits. */
export const ALONG_ROW = 1 << 28;
export const ALONG_COLUMN = 1 << 29;
/** The cell is empty, and a held record's value is previewed on it: its
 * note word holds that value's bit in place of its notes. */
export const PREVIEWED = 1 << 30;
/** The cell draws its part's strike (`play.click.strike`) in place of its
 * notes, its glyph centered on the side the join bits name, or on the cell
 * where they name none. */
export const STRUCK_WHOLE = 1 << 31;

// --- the edge word: on an answer on the edges, the tile's four sides --------
/** Side `d`'s value (up, right, down, left), {@link EDGE_VALUE_BITS} a side
 * from bit 0, 0 where the edge is open or the tile's side is the board's
 * rim. */
export const EDGE_VALUE_BITS = 2;
/** A rule breaks at side `d`'s edge: its mark is drawn in error. */
export const EDGE_ERR_SHIFT = 8;
/** Check & Save found side `d`'s edge wrong. */
export const EDGE_MISTAKE_SHIFT = 12;
/** The half-grid cursor (`edge-target.ts`) rests on side `d`'s edge. */
export const EDGE_CURSOR_SHIFT = 16;
/** The cursor rests on corner `k` of the tile, clockwise from the top left;
 * on its middle, the tile's word says so (`CURSOR`). */
export const CORNER_CURSOR_SHIFT = 20;
/** Side `d`'s line is one the line being drawn would add (`play.trace`),
 * on the bits a board of features uses, which has no edges' answer. */
export const EDGE_ADDED_SHIFT = 24;
/** Side `d`'s line is one the line being drawn would take up. */
export const EDGE_DROPPED_SHIFT = 28;
/** On a board of features, one more than the slot the cursor rests on, 0
 * where it is on none of the tile's (`features.ts`). */
export const FEATURE_CURSOR_SHIFT = 24;
/** On a board of features, the slots Check & Save found decided against the
 * answer, a bit a slot: four, which is why such a board has at most four
 * features (`checkFeatures`). */
export const FEATURE_WRONG_SHIFT = 28;

// --- the tint word: a colored clue's fill, and a claim's sides --------------
/** One more than the fill the cell wears (`layers/tints.ts`), or 0. */
export const TINT_FILL = 0b111;
/** The fill of a finished region holding a dark clue at a center, past the
 * colored clues' four. */
export const TINT_DARK = 5;
/** The cell is in a finished region that wears its shape's color
 * (`play.shapes`), a number from {@link TINT_SHAPE_SHIFT}, where a board of
 * shapes, which has no claims, keeps no side. */
export const TINT_SHAPED = 6;
/** The cell's piece is whole and wears its shape's color (`play.pieces`), a
 * number from {@link TINT_SHAPE_SHIFT} too. Its surface takes none. */
export const TINT_PIECE = 7;
export const TINT_SHAPE_SHIFT = 3;
export const TINT_SHAPE = 0b1111;
/** Side `d`'s wall bounds a claim not yet settled: one more than its clue's
 * line color, {@link TINT_SIDE_BITS} a side from this bit, or 0. */
export const TINT_SIDE_SHIFT = 3;
export const TINT_SIDE_BITS = 3;
/** Side `d`'s edge lies inside a claim, a bit a side: its open mark is not
 * drawn, as the claim's fill says it. */
export const TINT_INSIDE_SHIFT = 15;

/** Which of an extra's inks the square's number takes, from 1, or 0. */
export const NUMBER_INK_SHIFT = 29;
export const NUMBER_INK_BITS = 0b11;

/** Where what is selected stands apart from the cursor (`DrawnExtra.apart`),
 * the keyboard's cursor is on the cell: its corners are drawn over the
 * selection's wash. */
export const KEY_CURSOR = 1 << 20;

/** The walls read off the values (`play.walls`), {@link READ_WALL_BITS}
 * as `regionWalls` numbers them, from this bit. */
export const READ_WALLS_SHIFT = 21;
export const READ_WALL_BITS = 0xff;

/** A cell's walls and fill, its inset partition's walls (`-1` where the
 * board has none) and the diagonals through it: what a board never
 * changes, so no tile's key holds it. */
export type CellPart = {
  readonly walls: number;
  readonly fill: number;
  readonly inset: number;
  readonly diagonal: number;
};

/** What a cell's tile is drawn from this frame, and whether it changed. */
export type TileWords = {
  readonly k: number;
  readonly hk: number;
  readonly lk: number;
  readonly nk: number;
  /** The edge word, 0 on an answer on the cells. */
  readonly ek: number;
  /** The tint word (`layers/tints.ts`). */
  readonly tk: number;
  /** The aim word (`layers/aims.ts`): the arrow the square draws, 0 for
   * none. */
  readonly ak: number;
  readonly n: number;
  /** The cell's clues as drawn, which change with its board alone. */
  readonly clue: ShownClue | null;
  readonly part: CellPart | null;
  readonly label: string | null;
  /** Whether the cell is drawn dark, having no letter (`darkOf`): the
   * board's alone, so no word holds it. */
  readonly dark: boolean;
  /** A breach's labels on the cell, which no word has room for: a change to
   * them repaints the tile (`GridDrawState.breaches`). */
  readonly breach: Breach | null;
  /** The wash on the cell (`FillPalette.cellWashes`), by its index,
   * `-1` for none: in the draw state's `highlit` lane, which the key has no
   * room for. */
  readonly highlight: number;
  readonly anim: { readonly from: number; readonly frac: number } | null;
  readonly changed: boolean;
};

/** A raised value drawn over another tile than its own: its tile and its
 * words. */
export type RaisedAt = {
  readonly tile: Rect;
  readonly word: number;
  readonly hintWord: number;
  readonly noteWord: number;
};

/** The step to each of a cell's four sides, up, right, down, left. */
export const DIRS: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The direction from cell `a` to its orthogonal neighbor `b`, or `-1`. */
export function dirTo(w: number, a: number, b: number): number {
  const dx = (b % w) - (a % w);
  const dy = Math.floor(b / w) - Math.floor(a / w);
  return DIRS.findIndex(([x, y]) => x === dx && y === dy);
}
