/** The groups the walls close off that are finished regions (`play.closed`):
 * a group its module says is one region, with no rule broken in it.
 * `surface.ts` paints them. */

import { wallGroups } from "../../../solve/described-rules.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  listOf,
  ruledValues,
  spaceOf,
} from "../../board.ts";

/** Each board's finished cells, a board being immutable. */
const finishedBoards = new WeakMap<object, Uint8Array>();

/**
 * Per cell of board `b`, 1 where it lies in a finished region. A group is
 * judged on its own: its rules are read with every edge it does not touch
 * undecided, so a wall it shares with a group in error is no break of its
 * own, as a clue on a square outside it is none.
 */
export function finishedOf<C extends Clues<C>>(
  module: FillModule<C>,
  b: FillBoard<C>,
): Uint8Array | null {
  const { oneRegion } = module;
  const wall = module.play?.primary;
  if (oneRegion === undefined || wall === undefined) return null;
  const known = finishedBoards.get(b);
  if (known !== undefined) return known;
  const sp = spaceOf(module, b);
  const g = ruledValues(module, b);
  const out = new Uint8Array(sp.cells.length);
  const alone = new Uint8Array(g.length);
  const universes = module.deal?.universes ?? {};
  for (const G of wallGroups(g, sp, wall).cells.values()) {
    if (!oneRegion(G, sp, b.dealt)) continue;
    for (const c of G) out[c] = 1;
    alone.fill(0);
    for (const e of sp.edges)
      if (out[sp.edgeEnds[2 * e]] === 1 || out[sp.edgeEnds[2 * e + 1]] === 1)
        alone[e] = g[e];
    const outside = (kind: string, k: number): boolean =>
      universes[kind] === "cells" && out[listOf(b.dealt, kind as keyof C).at[k]] === 0;
    const broken = module
      .violations(alone, sp, b.dealt, b.variations)
      .some((v) => v.clue < 0 || !outside(v.rule.slice("clue.".length), v.clue));
    // Marked while it is judged, and kept only where it holds.
    for (const c of G) out[c] = broken ? 0 : 2;
  }
  for (let c = 0; c < out.length; c++) out[c] = out[c] === 2 ? 1 : 0;
  finishedBoards.set(b, out);
  return out;
}
