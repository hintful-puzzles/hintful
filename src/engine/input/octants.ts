/** The eight directions of a square grid, and the one a drag points in. */

import type { Point } from "../contract/types.ts";

/** The eight directions' steps, clockwise from north: the order
 * {@link octantOf} numbers them in. */
export const OCTANTS: readonly Point[] = [
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
];

/** The octant (0 north, then clockwise) of an offset, each taking the 45
 * degrees round its direction: `atan2(dx, -dy)` measures the angle clockwise
 * from north. */
export function octantOf(dx: number, dy: number): number {
  const angle = (Math.atan2(dx, -dy) + Math.PI / 8) / (Math.PI / 4);
  return Math.floor(angle + 16) & 7;
}
