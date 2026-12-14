/**
 * Where a board on a tiling lies on its canvas, which its drawing and its
 * input both read, and the sizes drawn on its grid.
 */

import type { Grid } from "../board/grid/index.ts";
import type { Point } from "../contract/types.ts";
import { pencilIndicatorReach } from "../render/pencil-indicator.ts";

export const clamp = (lo: number, v: number, hi: number): number =>
  Math.min(Math.max(lo, v), hi);

export const dotRadius = (ts: number): number => clamp(1, (ts * 2.5) / 32, 3);
export const lineThickness = (ts: number): number => clamp(1, (ts * 3) / 32, 3);
export const faintThickness = (ts: number): number => clamp(0.5, ts / 24, 1.5);

/** The gutter round the board, wide enough for what is drawn on a dot or an
 * edge of the rim, in whole pixels so every coordinate is one. */
export function tilingBorder(ts: number): number {
  const cursorDisc = clamp(4, 2 * dotRadius(ts) + 2, 9);
  const cornerNote = 0.45 * ts + 6;
  return Math.ceil(
    Math.max(dotRadius(ts), cursorDisc, cornerNote, pencilIndicatorReach(ts)),
  );
}

/** Where the grid's point `(x, y)` lies on the canvas. */
export function tilingPoint(g: Grid, ts: number, x: number, y: number): Point {
  const border = tilingBorder(ts);
  return {
    x: Math.round(((x - g.lowestX) * ts) / g.tileSize) + border,
    y: Math.round(((y - g.lowestY) * ts) / g.tileSize) + border,
  };
}

/** The grid point under pixel `p`, the other way from {@link tilingPoint}. */
export function tilingGridPoint(g: Grid, ts: number, p: Point): Point {
  const border = tilingBorder(ts);
  // Truncated as upstream's integer division: grid coordinates are negative
  // on several tilings, and in the margin, where rounding down would differ.
  return {
    x: Math.trunc(((p.x - border) * g.tileSize) / ts) + g.lowestX,
    y: Math.trunc(((p.y - border) * g.tileSize) / ts) + g.lowestY,
  };
}
