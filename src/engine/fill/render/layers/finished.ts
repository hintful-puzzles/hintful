/** The groups the walls close off that are finished regions (`play.closed`):
 * a group its module says is one region, with no rule broken in it.
 * `surface.ts` paints them. */

import { wallGroups } from "../../../solve/described-rules.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  ruledValues,
  spaceOf,
} from "../../board.ts";
import { breaksAlone } from "../../claims.ts";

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
  for (const G of wallGroups(g, sp, wall).cells.values())
    if (oneRegion(G, sp, b.dealt) && !breaksAlone(module, b, sp, g, G))
      for (const c of G) out[c] = 1;
  finishedBoards.set(b, out);
  return out;
}
