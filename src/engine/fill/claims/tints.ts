/** How a claim is drawn: its squares in its clue's fill, its walls in that
 * fill's line color, and no mark on the edges inside it. */

import { type FillBoard, type FillModule, spaceOf } from "../board.ts";
import {
  dirTo,
  TINT_FILL,
  TINT_INSIDE_SHIFT,
  TINT_SIDE_BITS,
  TINT_SIDE_SHIFT,
} from "../render/tile-word.ts";
import { claimsOf } from "./claims.ts";

/**
 * Writes the claims of board `b` into its tint words `out` (`tile-word.ts`),
 * `clue` the fill of the clue each square holds, -1 for none. A claim not yet
 * settled wears its clue's fill, as a patch the moment it is drawn, and each
 * of its walls its clue's line color, so it reads as the player's to shape and
 * not as the region's end, but against a group whose walls stand, whose wall
 * it is; and each edge inside a claim is marked, whose open mark the fill says.
 */
export function claimTints(
  module: FillModule,
  b: FillBoard,
  clue: Int32Array,
  out: Uint32Array,
): void {
  const sp = spaceOf(module, b);
  const claims = claimsOf(module, b, sp);
  const wall = module.play?.primary;
  if (claims === null) return;
  const { owner, settled, standing } = claims;
  const loose = (c: number): boolean => owner[c] >= 0 && settled[c] === 0;
  for (let c = 0; c < out.length; c++)
    if (loose(c) && clue[owner[c]] >= 0)
      out[c] = (out[c] & ~TINT_FILL) | (clue[owner[c]] + 1);
  /** The line color, one more, of the wall between `c` and `d` on `c`'s
   * side: its own claim's, else the one's across, where the other side's
   * walls do not stand. */
  const lineOf = (c: number, d: number): number => {
    const by =
      loose(c) && standing[d] === 0 ? c : loose(d) && standing[c] === 0 ? d : -1;
    return by < 0 ? 0 : clue[owner[by]] + 1;
  };
  for (const e of sp.edges) {
    const a = sp.edgeEnds[2 * e];
    const z = sp.edgeEnds[2 * e + 1];
    for (const [c, d] of [
      [a, z],
      [z, a],
    ] as const) {
      const side = dirTo(b.w, c, d);
      if (owner[c] >= 0 && owner[c] === owner[d])
        out[c] |= 1 << (TINT_INSIDE_SHIFT + side);
      else if (b.values[e] === wall)
        out[c] |= lineOf(c, d) << (TINT_SIDE_SHIFT + TINT_SIDE_BITS * side);
    }
  }
}
