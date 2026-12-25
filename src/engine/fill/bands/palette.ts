/** The colors of a board of rubber bands (`play.bands`), which its keys wear
 * too. */

import { unfinishedPiece } from "../../color/color-token.ts";
import { FREE_TWELVE, FREE_TWELVE_TEXT } from "../../color/colors.ts";
import { cellSurface, GRID_DARK, INK } from "../../color/palette.ts";
import { FIRST_GAME_SLOT, rolePalette } from "../../color/roles.ts";
import type { Color } from "../../contract/types.ts";

/** How many colors a line may be painted in, as many as are told apart. */
export const COLORS = FREE_TWELVE.length;

export const COL_BOARD = FIRST_GAME_SLOT;
/** A line's edge, and a line not painted. */
export const COL_EDGE = FIRST_GAME_SLOT + 1;
export const COL_HOLLOW = FIRST_GAME_SLOT + 2;
export const COL_PEG = FIRST_GAME_SLOT + 3;
/** The first of the colors a line is painted in, which mean nothing, of what is
 * written on each, and of each as a band not closed yet wears it. */
export const COL_BAND = FIRST_GAME_SLOT + 4;
export const COL_SYMBOL = COL_BAND + COLORS;
export const COL_OPEN = COL_SYMBOL + COLORS;

export function bandsPalette(background: Color): Color[] {
  const out = rolePalette(background);
  out[COL_BOARD] = cellSurface(background);
  out[COL_EDGE] = INK;
  out[COL_HOLLOW] = background;
  out[COL_PEG] = GRID_DARK;
  for (const [k, color] of FREE_TWELVE.entries()) {
    out[COL_BAND + k] = color;
    out[COL_SYMBOL + k] = FREE_TWELVE_TEXT[k];
    out[COL_OPEN + k] = unfinishedPiece(out[COL_BOARD], color);
  }
  return out;
}

/** Color `k`, from 1, as its place among those drawn. */
export const placeOf = (k: number): number => (k - 1) % COLORS;
