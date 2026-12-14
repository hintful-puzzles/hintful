/**
 * The loops a grid of wire tiles (`wires.ts`) makes as they are turned, over
 * the shared `board/findloop.ts`: upstream net.c's loop finder.
 *
 * A wire is *part of a loop* when it connects two tiles that are joined by
 * some other path too, that is, when it is not a bridge. The returned array
 * holds, per tile, `dir << ERR_SHIFT` for every direction whose wire is a
 * loop's, so a non-zero entry means "this tile touches a loop".
 */

import { findLoops } from "../board/findloop.ts";
import { DIRECTIONS, opposite } from "../board/square-edges.ts";
import { offset } from "./wires.ts";

/** Upstream `ERR(dir) = dir << 6`. The error/loop flag for a direction. */
export const ERR_SHIFT = 6;

/**
 * Per-tile loop-edge flags. `between` restricts the analysis to edges between
 * two tiles that both carry that bit (Net's locks, for a player who asks to
 * see only settled loops); 0 considers every wired connection. `barriers` may be `null`
 * (generation, where the grid is treated as fully toroidal — upstream passes
 * `NULL` and the wrapped offset regardless of the wrapping param).
 */
export function computeLoops(
  w: number,
  h: number,
  tiles: Uint8Array,
  barriers: Uint8Array | null,
  between = 0,
): Int32Array {
  /** The tile that `v`'s wire in direction `dir` links to, or -1 for none. */
  const linked = (v: number, dir: number): number => {
    if (!(tiles[v] & dir) || (barriers && barriers[v] & dir)) return -1;
    const o = offset(v % w, Math.floor(v / w), dir, w, h);
    const v1 = o.y * w + o.x;
    if (between !== 0 && !(tiles[v] & tiles[v1] & between)) return -1;
    return tiles[v1] & opposite(dir) ? v1 : -1;
  };

  const fls = findLoops(w * h, (v) => {
    const out: number[] = [];
    for (const dir of DIRECTIONS) {
      const v1 = linked(v, dir);
      if (v1 >= 0) out.push(v1);
    }
    return out;
  });

  const loops = new Int32Array(w * h);
  for (let v = 0; v < w * h; v++) {
    for (const dir of DIRECTIONS) {
      const v1 = linked(v, dir);
      if (v1 >= 0 && fls.isLoopEdge(v, v1)) loops[v] |= dir << ERR_SHIFT;
    }
  }
  return loops;
}
