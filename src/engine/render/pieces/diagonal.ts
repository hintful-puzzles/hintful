/**
 * A line from corner to corner of its square, falling (`\`) or rising (`/`)
 * to the right (Slant's). Its ends reach the square's corners, so a line
 * meets those in the squares diagonally beside it.
 */

import { INK } from "../../color/palette.ts";
import { COL_ERROR } from "../../color/roles.ts";
import type { Painter } from "./painter.ts";

const diagonal = (rising: boolean): Painter => ({
  colors: () => [INK],
  surface: null,
  paint(dr, tile, slot, error) {
    const color = error ? COL_ERROR : slot[0];
    const t = Math.max(1, Math.round(tile.w / 24));
    const [x0, x1] = rising ? [tile.x + tile.w, tile.x] : [tile.x, tile.x + tile.w];
    const { y } = tile;
    const y1 = tile.y + tile.h;
    // A band `2t + 1` pixels across, mitered into the two corners.
    const inward = rising ? -t : t;
    dr.drawPolygon(
      [
        { x: x0, y },
        { x: x0 + inward, y },
        { x: x1, y: y1 - t },
        { x: x1, y: y1 },
        { x: x1 - inward, y: y1 },
        { x: x0, y: y + t },
      ],
      color,
      color,
    );
  },
});

/** `\`. */
export const falling: Painter = diagonal(false);

/** `/`. */
export const rising: Painter = diagonal(true);
