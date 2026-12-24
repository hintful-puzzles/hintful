/** Where two stretches of rope cross. */

import { turn } from "../../board/plane.ts";
import type { Point } from "../../contract/types.ts";

/** How far along `p q` it crosses `y z`, or `null`. No three points of a
 * board lie on a line (`pegPoint` in `board.ts`). */
export function crossedAt(p: Point, q: Point, y: Point, z: Point): number | null {
  const [a, b] = [turn(y, z, p), turn(y, z, q)];
  if (a > 0 === b > 0) return null;
  if (turn(p, q, y) > 0 === turn(p, q, z) > 0) return null;
  return a / (a - b);
}
