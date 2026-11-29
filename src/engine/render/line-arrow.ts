/**
 * The arrow beside a line of the grid that slides it the way it points. The
 * hint's arrow is the same shape in the hint's color and wears no ring: the
 * color alone says which to press.
 */

import type { GameDrawing } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";

/** An arrow's fill: a color, or the hint's ink, which the engine owns. */
export type LineArrowFill = number | "hinted";

/** The arrow in the middle of the tile-sized square whose middle is `middle`,
 * pointing one step of `way`. */
export function drawLineArrow(
  dr: GameDrawing,
  ts: number,
  middle: Point,
  way: Point,
  fill: LineArrowFill,
  outline: number,
): void {
  /** The point `on` quarter tiles the way it points, and `aside` to its
   * right. */
  const point = (aside: number, on: number): Point => ({
    x: middle.x + ((on * way.x - aside * way.y) * ts) / 4,
    y: middle.y + ((on * way.y + aside * way.x) * ts) / 4,
  });
  const corners = [
    point(0, 1),
    point(1, 0),
    point(0.5, 0),
    point(0.5, -1),
    point(-0.5, -1),
    point(-0.5, 0),
    point(-1, 0),
  ];
  if (fill === "hinted") dr.drawRingInkPolygon(corners, outline);
  else dr.drawPolygon(corners, fill, outline);
}
