/**
 * The keyboard cursor of a board whose targets lie anywhere (a pile of
 * sticks, bands across pegs): each target shows at a point of its own, and an
 * arrow steps to the nearest one that way.
 */

import { need } from "../contract/need.ts";
import type { Point } from "../contract/types.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  type GridCursor,
} from "./pointer.ts";

/** Each arrow's step along the two axes, `y` growing downward. */
const DELTA: Readonly<Record<number, readonly [number, number]>> = {
  [CURSOR_UP]: [0, -1],
  [CURSOR_DOWN]: [0, 1],
  [CURSOR_LEFT]: [-1, 0],
  [CURSOR_RIGHT]: [1, 0],
};

/** The target nearest target `from`, of those `ahead` holds of, or -1. */
function nearest(
  at: readonly (Point | null)[],
  from: number,
  ahead: (dx: number, dy: number) => boolean,
): number {
  const here = need(at[from], "the point the cursor is on");
  let best = -1;
  let bestD = Infinity;
  for (const [i, p] of at.entries()) {
    if (i === from || p === null) continue;
    const [dx, dy] = [p.x - here.x, p.y - here.y];
    const d = dx * dx + dy * dy;
    if (d < bestD && ahead(dx, dy)) [best, bestD] = [i, d];
  }
  return best;
}

/** Whether a way lies within an eighth of a turn either side of an arrow's. */
const toward =
  ([ux, uy]: readonly [number, number]) =>
  (dx: number, dy: number): boolean =>
    (dx !== 0 || dy !== 0) &&
    (ux === 0 ? uy * dy >= Math.abs(dx) : ux * dx >= Math.abs(dy));

/** An arrow moves the cursor, its `x` a target's index, to the nearest target
 * that way, a shown cursor staying where none is; `at` is where each target
 * shows, `null` for one not there. A hidden cursor is shown, where it was if
 * that target is still there, and moves on the same press, as a grid's does:
 * to the nearest target of all where none lies that way. `true` where anything
 * changed. */
export function stepToNearest(
  at: readonly (Point | null)[],
  cursor: GridCursor,
  button: number,
): boolean {
  const shown = cursor.visible;
  cursor.visible = true;
  const n = at.length;
  let from = -1;
  for (let k = 0; k < n && from < 0; k++)
    if (at[(cursor.x + k) % n] !== null) from = (cursor.x + k) % n;
  if (from < 0) return !shown;
  const way = DELTA[button];
  const ahead = way === undefined ? -1 : nearest(at, from, toward(way));
  const to = ahead < 0 && !shown ? nearest(at, from, () => true) : ahead;
  const next = to < 0 ? from : to;
  const moved = next !== cursor.x;
  cursor.x = next;
  cursor.y = 0;
  return moved || !shown;
}
