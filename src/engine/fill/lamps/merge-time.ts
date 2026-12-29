/** The clock of two lamps combined on a board of lamps (`play.lamps`), whichever
 * of the two things they make: a note (`merge-draw.ts`) or a tie (`tie-draw.ts`). */

import type { Rect } from "../../contract/types.ts";

/** The seconds by which what moves has lifted, met, lost the arrows that point
 * opposite ways, and settled. */
export const LIFTED = 0.2;
export const MET = 0.7;
export const CANCELED = 1.05;
export const SETTLED = 1.3;

/** How far `time` is from `from` to `to`, 0 to 1, slow at both ends. */
export function along(time: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The row `t` of the way from `a` to `b`. */
export const between = (a: Rect, b: Rect, t: number): Rect => ({
  ...b,
  y: Math.round(a.y + (b.y - a.y) * t),
});
