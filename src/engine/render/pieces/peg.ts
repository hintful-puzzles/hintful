/**
 * The ten free colors (`FREE`), each a painter whose piece is a round peg in
 * the color, for a board whose values are colors and nothing more (Guess's).
 * A note of one is a solid block of the color: a color still possible is
 * there, and one ruled out is not. Either may carry its value's numeral,
 * which the key placing it is painted in the color with.
 */

import { FREE, FREE_TEXT } from "../../color/colors.ts";
import { INK } from "../../color/palette.ts";
import type { Color } from "../../contract/types.ts";
import type { Painter } from "./painter.ts";

/** A peg's radius as a share of its cell. */
const RADIUS = 0.38;

function pegOf(k: number): Painter {
  const colors: readonly Color[] = [FREE[k], INK, FREE_TEXT[k]];
  return {
    colors: () => colors,
    surface: null,
    swatch: 0,
    label: 2,
    paint(dr, tile, slot, _error, { grown = 1 } = {}) {
      const center = { x: tile.x + tile.w / 2, y: tile.y + tile.h / 2 };
      dr.drawCircle(center, Math.floor(tile.w * RADIUS * grown), slot[0], slot[1]);
    },
    note(dr, box, slot) {
      const inset = Math.max(1, Math.round(box.w * 0.12));
      dr.drawRect(
        {
          x: box.x + inset,
          y: box.y + inset,
          w: box.w - 2 * inset,
          h: box.h - 2 * inset,
        },
        slot[0],
      );
    },
  };
}

export const peg1 = pegOf(0);
export const peg2 = pegOf(1);
export const peg3 = pegOf(2);
export const peg4 = pegOf(3);
export const peg5 = pegOf(4);
export const peg6 = pegOf(5);
export const peg7 = pegOf(6);
export const peg8 = pegOf(7);
export const peg9 = pegOf(8);
export const peg10 = pegOf(9);
