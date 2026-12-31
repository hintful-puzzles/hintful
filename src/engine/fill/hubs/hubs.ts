/**
 * A board of hubs (`play.hubs`) as its drawing and its input read it: each
 * square with a number a hub, and toward each of its eight neighbors a spoke,
 * which is half of the edge to it on a king's space.
 */

import { need } from "../../contract/need.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import { listOf } from "../clues.ts";
import { isLineValue } from "../play.ts";

/** The eight directions from a hub, clockwise from the right; the opposite of
 * `d` is `d ^ 4`. */
export const HUB_DIRS: readonly { readonly dx: number; readonly dy: number }[] = [
  { dx: 1, dy: 0 },
  { dx: 1, dy: 1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: -1, dy: -1 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: -1 },
];

/** What a spoke shows: none where no line can be, open, a line, or unused,
 * marked by the player or crossed by a line. */
export const SPOKE_HIDDEN = 0;
export const SPOKE_OPEN = 1;
export const SPOKE_LINE = 2;
export const SPOKE_UNUSED = 3;

/** The spoke `d` of the packed hub `word`, two bits a direction. */
export const spokeOf = (word: number, d: number): number => (word >>> (2 * d)) & 3;

/** The space's edge from square `c` toward direction `d`, `-1` where none
 * is. */
export function edgeToward(sp: GridSpace, c: number, d: number): number {
  const x = (c % sp.w) + HUB_DIRS[d].dx;
  const y = Math.floor(c / sp.w) + HUB_DIRS[d].dy;
  return x < 0 || y < 0 || x >= sp.w || y >= sp.h ? -1 : sp.edgeOf(c, y * sp.w + x);
}

/** A board's hubs: each square's number, 0 where it has no hub, and its
 * spokes, packed. */
export interface Hubs {
  readonly numbers: Int32Array;
  readonly spokes: Uint16Array;
}

/** The hubs of board `b` of `module`'s. */
export function hubsOf(module: FillModule, b: FillBoard): Hubs {
  const play = need(module.play, "play");
  const sp = spaceOf(module, b);
  const list = listOf(b.dealt, need(play.hubs, "play hubs").clue);
  const numbers = new Int32Array(sp.cells.length);
  list.at.forEach((c, k) => {
    numbers[c] = list.v[k];
  });
  const lined = (e: number): boolean => isLineValue(play, b.values[e]);
  const spokes = new Uint16Array(sp.cells.length);
  for (const c of sp.cells)
    for (let d = 0; d < 8; d++) {
      const e = edgeToward(sp, c, d);
      // An edge the board deals at no line is one no line can take.
      if (e < 0 || (b.fixed[e] !== 0 && !lined(e))) continue;
      const x = sp.crossing[e];
      const spoke = lined(e)
        ? SPOKE_LINE
        : b.values[e] === play.secondary || (x >= 0 && lined(x))
          ? SPOKE_UNUSED
          : SPOKE_OPEN;
      spokes[c] |= spoke << (2 * d);
    }
  return { numbers, spokes };
}
