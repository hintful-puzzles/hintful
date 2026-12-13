/**
 * A line from corner to corner of its square, falling (`\`) or rising (`/`)
 * to the right (Slant's). Its ends reach the square's corners, so a line
 * meets those in the squares diagonally beside it.
 */

import { INK } from "../../color/palette.ts";
import { COL_ERROR } from "../../color/roles.ts";
import type { GameDrawing } from "../../contract/game.ts";
import type { Rect } from "../../contract/types.ts";
import type { Painter } from "./painter.ts";

/** How far a diagonal of a tile `w` wide reaches to either side of its
 * corners, along the tile's sides. */
const reach = (w: number): number => Math.max(1, Math.round(w / 24));

/** What a diagonal ending at `corner` of `tile`, from a square across one of
 * its sides there, shows inside `tile`. */
export function cornerStub(
  dr: GameDrawing,
  tile: Rect,
  corner: number,
  color: number,
): void {
  const t = reach(tile.w);
  const right = corner === 1 || corner === 2;
  const bottom = corner >= 2;
  const x = right ? tile.x + tile.w : tile.x;
  const y = bottom ? tile.y + tile.h : tile.y;
  dr.drawPolygon(
    [
      { x, y },
      { x: x + (right ? -t : t), y },
      { x, y: y + (bottom ? -t : t) },
    ],
    color,
    color,
  );
}

const diagonal = (rising: boolean): Painter => ({
  colors: () => [INK],
  reaches: rising ? [1, 3] : [0, 2],
  surface: null,
  paint(dr, tile, slot, error) {
    const color = error ? COL_ERROR : slot[0];
    const t = reach(tile.w);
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
