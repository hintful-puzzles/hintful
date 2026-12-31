/**
 * An answer built and then mended a value at a time (`sample.redrawn`), for
 * clues that say little of an answer drawn at random. A sum says little of
 * its run: of some 8,000 boards of digits drawn on crossing runs, from 4x4 to
 * 11x11, the run sums settled one (2026-12-31). So a square the ladder leaves
 * open is given another value the rules allow, and the board kept where the
 * ladder then rules out no fewer values.
 */

import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { randomUpto } from "../../random/index.ts";
import { ladderTechniques, runLadder } from "../../solve/ladder-runtime.ts";
import { capsOf, marksOf } from "../solving.ts";
import type { DealContext } from "./context.ts";
import { type MendMove, mendToTier, type Standing } from "./mend-walk.ts";

/** The moves a mend may make without a new best before the answer is drawn
 * again. */
const STALL = 200;

/** The standing of answer `g` at `tier`, what is left the values the ladder
 * has not ruled out; `null` where `g` breaks a rule. Counting the squares left
 * open instead dealt 7x7 boards twice as slow (2026-12-31): most moves change
 * no square's being open, and the walk went blind. */
function standing(cx: DealContext, g: Int16Array, tier: number): Standing | null {
  const { module, sp, given, variations } = cx;
  const clues = module.deriveClues(g, sp, {}, given);
  if (!module.isAnswer(g, sp, clues, variations)) return null;
  const { marks, ok, entries } = marksOf(module, cx.board(clues));
  if (
    !ok ||
    runLadder(marks, ladderTechniques(marks, entries, capsOf(module, tier), {}))
  )
    throw new Error("deal: the ladder refuses the answer dealt");
  const open = sp.cells.filter((c) => marks.grid[c] === 0);
  const left = open.reduce((n, c) => n + marks.candCount(c) - 1, 0);
  return { g, clues, open, left };
}

/** `drawn` mended until the ladder finishes its board at `tier` and not at the
 * tier below; `null` where it is to be drawn again. */
export function redrawn(
  cx: DealContext,
  drawn: Int16Array,
  tier: number,
): Int16Array | null {
  const { module, sp, rs } = cx;
  const first = standing(cx, drawn, tier);
  if (first === null) return drawRejected("fill: the answer built breaks a rule");
  const moved: MendMove = ({ g, clues }, cells) => {
    const c = cells[randomUpto(rs, cells.length)];
    const values: number[] = [];
    for (let m = module.domainOf(sp, clues, c) & ~(1 << g[c]); m !== 0; m &= m - 1)
      values.push(31 - Math.clz32(m & -m));
    shuffle(values, rs);
    for (const v of values) {
      const next = standing(cx, g.with(c, v), tier);
      if (next !== null) return next;
    }
    return null;
  };
  return mendToTier(cx, first, moved, tier, STALL)?.g ?? null;
}
