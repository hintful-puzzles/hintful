/**
 * A painter draws one piece in a cell: what a fill game's description names
 * by `paint:` for each value (`engine/fill/render/palette.ts`). It declares the colors
 * it is drawn in, so the board's palette is the painters' colors and no game
 * numbers a slot of its own.
 */

import type { ColorWord } from "../../contract/color-word.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Color, Rect } from "../../contract/types.ts";
import type { PairIndex } from "../piece.ts";

export interface Painter {
  /** The colors the piece is drawn in, from the board's background, each
   * one of the palette's named colors. Two painters naming one color share
   * its slot, since it means one thing on the board (the ground under a
   * tent, a tree and grass). */
  colors(background: Color): readonly Color[];
  /** The surface a cell holding the piece takes, as an index into
   * {@link colors}, or `null` for the board's surface of an undecided cell. */
  readonly surface: number | null;
  /** Where the piece is a color and nothing more, the index into
   * {@link colors} of that color: the key placing it is painted in it. */
  readonly swatch?: number;
  /** The index into {@link colors} of the color a numeral is written over
   * the piece in, where the player may number the pieces. */
  readonly label?: number;
  /** What a player calls the color a {@link swatch} is, in each scheme,
   * where a sentence may name it (Map's pink, a maroon on a dark board). */
  readonly word?: ColorWord;
  /** The member of the two-state pair the piece is, which a hint names it
   * by (`PAIR_NAMES`), where it is one. */
  readonly pair?: PairIndex;
  /** The line the piece runs along, where it is a line through its cell: a
   * drag along that line places it, and it rules no other piece out. */
  readonly axis?: "row" | "column";
  /** Whether {@link paint} draws a piece just placed by its `grown`, so a
   * placement of it is worth an animation. */
  readonly grows?: boolean;
  /** Whether the piece is dark, so a number written over it is light. */
  readonly dark?: boolean;
  /** Whether two of the piece side by side, each beside no other, are drawn
   * as one: {@link paint} is told the side its other half is on. */
  readonly joins?: boolean;
  /** Whether the piece runs straight through alike pieces in a line, as one
   * hull, two of which never touch, even at a corner: {@link paint} is told the sides it runs on to, or `JOINED_OPEN`
   * where the board does not yet say which way it runs. */
  readonly runs?: boolean;
  /** The way the piece points, a step across the grid (`[0, -1]` up), where
   * it is an arrow: a note of it sits on that side of its cell, where every
   * piece of the board points. */
  readonly points?: readonly [number, number];
  /** What a cell the puzzle gave holding the piece draws in place of
   * {@link paint}, to tell it from one the player placed (Boats' waves on
   * given water, where the player's water takes the cross). */
  given?(dr: GameDrawing, tile: Rect, slot: readonly number[]): void;
  /** What a note of the piece draws in `box`, in place of {@link paint}
   * small, where the piece in the player's colors would not read as a note
   * (Rome's arrow, a stroke the same weight whoever drew it). */
  note?(dr: GameDrawing, box: Rect, slot: readonly number[]): void;
  /** The corners of its cell the piece is drawn into, clockwise from the top
   * left. It spills past a corner into the cells sharing a side there, which
   * draw that spill themselves ({@link stubOf}), each tile being clipped to
   * its own box. */
  readonly reaches?: readonly number[];
  /**
   * Draw the piece in `tile`, the cell's whole box, the color at index `i`
   * of {@link colors} in slot `slot[i]`. `error` where a rule breaks at the
   * cell, which a piece shows in the error role. `how` is what the cell says
   * of the piece beyond that, where it says anything.
   */
  paint(
    dr: GameDrawing,
    tile: Rect,
    slot: readonly number[],
    error: boolean,
    how?: Placing,
  ): void;
}

/** How a piece stands in its cell, each field left out where it is as usual. */
export interface Placing {
  /** From 0 to 1, how far a piece just placed has grown from the middle of
   * its cell; a piece that does not grow is drawn whole. */
  readonly grown?: number;
  /** A number takes the middle of the cell, which a mark that is no piece
   * leaves to it. */
  readonly occupied?: boolean;
  /** For a piece that {@link Painter.joins}, the side its other half is on
   * (`JOIN_*`, `piece.ts`), or 0. */
  readonly joined?: number;
}

/** The box of a tile's surface: inside the grid line on its top and left. */
export const surfaceOf = (tile: Rect): Rect => ({
  x: tile.x + 1,
  y: tile.y + 1,
  w: tile.w - 1,
  h: tile.h - 1,
});
