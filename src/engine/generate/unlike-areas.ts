/**
 * A grid divided into regions no two of which, side by side, are of one size,
 * each square given its region's size: upstream filling.c's `make_board`.
 *
 * Not a merge whose rule permits a join (`divide.ts`): here two neighboring
 * regions of one size must become one, and nothing else joins. Each square in
 * a random order whose region touches another of its size joins the smallest
 * neighboring region it may, each smaller one passed over one time in ten; a
 * draw with such a square and no join is thrown away whole. Then each region
 * of one square joins a neighbor where the joined region keeps the rule.
 *
 * A draw is thrown away more often the larger the grid: 17x17 takes a mean of
 * 290 draws of at most 9, 20x20 2,800 and 25x25 none in 200,000 (measured
 * 2026-10-10), so a large board is left to the deal's deadline.
 */

import { Dsf } from "../board/dsf.ts";
import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";

/** One draw of the division as each square's region size, or `null` where two
 * regions of one size touch and neither may grow. */
function drawn(
  sp: Pick<GridSpace, "cells" | "adj4">,
  most: number,
  rs: RandomState,
): Int32Array | null {
  const order = Array.from(sp.cells);
  const dsf = new Dsf(order.length);
  shuffle(order, rs);
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of order) {
      const own = dsf.canonify(c);
      const size = dsf.size(own);
      let join = -1;
      let smallest = most - size + 1;
      let clash = false;
      const around = Array.from(sp.adj4[c]);
      shuffle(around, rs);
      for (const o of around) {
        const other = dsf.canonify(o);
        if (other === own) continue;
        const theirs = dsf.size(other);
        if (theirs === size) clash = true;
        if (theirs < smallest && randomUpto(rs, 10) !== 0) {
          smallest = theirs;
          join = other;
        }
      }
      if (!clash) continue;
      if (join < 0) return null;
      dsf.merge(own, join);
      changed = true;
    }
  }
  return Int32Array.from(order.keys(), (c) => dsf.size(c));
}

/** The squares side by side from `from` holding `from`'s value, `from` first. */
function areaOf(
  sp: Pick<GridSpace, "adj4">,
  g: ArrayLike<number>,
  from: number,
): number[] {
  const out = [from];
  const seen = new Set(out);
  for (let i = 0; i < out.length; i++)
    for (const o of sp.adj4[out[i]])
      if (!seen.has(o) && g[o] === g[from]) {
        seen.add(o);
        out.push(o);
      }
  return out;
}

/** Each region of one square joined to a neighbor, the first in `adj4`'s
 * order whose joined region is at most `most` and touches none of its size. */
function joinLoneSquares(
  sp: Pick<GridSpace, "cells" | "adj4">,
  g: Int32Array,
  most: number,
): void {
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of sp.cells) {
      if (g[c] !== 1) continue;
      for (const o of sp.adj4[c]) {
        const n = g[o];
        if (n === most) continue;
        g[c] = n;
        const area = areaOf(sp, g, c);
        const size = area.length;
        const inside = new Set(area);
        const fits =
          size <= most &&
          area.every((a) => sp.adj4[a].every((b) => inside.has(b) || g[b] !== size));
        if (!fits) {
          g[c] = 1;
          continue;
        }
        for (const a of area) g[a] = size;
        changed = true;
        break;
      }
    }
  }
}

/** Each square of `sp` holding the size of its region, at most `most`, no two
 * regions of one size side by side. */
export function unlikeAreas(
  sp: Pick<GridSpace, "cells" | "adj4">,
  most: number,
  rs: RandomState,
): Int32Array {
  const attempt = retryLimit("generate: regions unlike their neighbors");
  for (;;) {
    attempt();
    const g = drawn(sp, most, rs);
    if (g === null) continue;
    joinLoneSquares(sp, g, most);
    return g;
  }
}
