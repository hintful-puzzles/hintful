/** Whether a rule breaks in one group of a board of walls, read on its own. */

import type { GridSpace } from "../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "./board.ts";
import { listOf } from "./clues.ts";

/**
 * Whether a rule breaks in group `G` of the values `g` on board `b`, its
 * space `sp`, read on its own: with every edge it does not touch undecided, so
 * a wall it shares with a group in error is no break of its own, as a clue on a
 * square outside it is none.
 */
export function breaksAlone(
  module: FillModule,
  b: FillBoard,
  sp: GridSpace,
  g: ArrayLike<number>,
  G: readonly number[],
): boolean {
  const inside = new Uint8Array(sp.cells.length);
  for (const c of G) inside[c] = 1;
  const alone = new Uint8Array(g.length);
  for (const e of sp.edges)
    if (inside[sp.edgeEnds[2 * e]] === 1 || inside[sp.edgeEnds[2 * e + 1]] === 1)
      alone[e] = g[e];
  const universes = module.deal?.universes ?? {};
  const outside = (kind: string, k: number): boolean =>
    universes[kind] === "cells" && inside[listOf(b.dealt, kind).at[k]] === 0;
  return module
    .violations(alone, sp, b.dealt, b.variations)
    .some((v) => v.clue < 0 || !outside(v.rule.slice("clue.".length), v.clue));
}
