/**
 * A square drawn as the dot of a lattice (`play.lattice`): a dot at its
 * middle, and half of the grid line to each square beside it that a line may
 * still run to.
 */

import { COL_GRID } from "../palette.ts";
import { DIRS, EDGE_VALUE_BITS } from "../tile-word.ts";
import type { TileFrame } from "./layer.ts";

/** The dot and the lines of a square on a board `boardW` wide. `cross` is
 * the value a crossed edge holds, whose line is left out. */
export function paintLattice(
  { dr, ts, at, tx, ty, edgeWord }: TileFrame,
  boardW: number,
  cross?: number,
): void {
  const [x, y, h] = at;
  const half = Math.floor(ts / 2);
  const middle = { x: tx + half, y: ty + half };
  for (const [d, [dx, dy]] of DIRS.entries()) {
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 0 || ny < 0 || nx >= boardW || ny >= h) continue;
    if (((edgeWord >> (EDGE_VALUE_BITS * d)) & ((1 << EDGE_VALUE_BITS) - 1)) === cross)
      continue;
    dr.drawLine(
      middle,
      { x: middle.x + dx * half, y: middle.y + dy * half },
      COL_GRID,
      1,
    );
  }
  dr.drawCircle(middle, Math.max(2, Math.floor(ts / 10)), COL_GRID, COL_GRID);
}
