/**
 * A partition sampled as walls and mended where the ladder stops
 * (`sample: { walls, mend: true }`): a division drawn at random seldom has
 * one answer the ladder reaches with every clue shown, so it is not thrown
 * away. The parts round an edge the ladder leaves undecided are divided
 * again among themselves, and the step is kept if it leaves no more edges
 * undecided than before. Palisade's generator, which measured one division
 * in 18 kept as drawn at 6x6 in threes, and none in a thousand at 9x9.
 */

import { retryLimit } from "../../contract/retry-limit.ts";
import { redivide, regionsBeside } from "../../generate/redivide.ts";
import { randomUpto } from "../../random/index.ts";
import { type Clues, heldValues } from "../board.ts";
import { type WallsSample, wallsOf } from "../sample.ts";
import { solveBoard } from "../solving.ts";
import type { DealContext } from "./context.ts";

/**
 * The parts divided again at a time: those either side of an undecided edge
 * and their neighbors, from {@link NARROWEST} up to {@link WIDEST}, one more
 * for every {@link WIDEN_AFTER} steps that have left no fewer edges
 * undecided, and then from the narrowest again.
 *
 * Few parts cannot leave some stalls: in Palisade, two I-shaped regions of
 * three along the rim and an L against them can be cut one other way, which
 * gives every square the same clue. Many at once seldom leave a step worth
 * keeping. Measured on Palisade 2026-10-10, boards on which its generator
 * gave up, of 2,000 at 6x6 in threes and of 1,000 at 9x9: 150 and 260 at
 * three regions, none and 5 at four, none and none at four to eight.
 */
const NARROWEST = 4;
const WIDEST = 8;
const WIDEN_AFTER = 20;

/** One step in this many may leave more edges undecided, by up to
 * {@link WORSE_BY}. Measured on Palisade 2026-10-10, 300 boards of 9x9 in
 * threes, the median solver runs to a board were 94 without and 28 with. */
const WORSE_ONE_IN = 8;
const WORSE_BY = 3;

/** The answer of `drawn`, each cell's part, mended until the deal's lowest
 * tier finishes it with every clue shown. */
export function mendedWalls<C extends Clues<C>>(
  sample: WallsSample,
  cx: DealContext<C>,
  drawn: Int32Array,
): Int16Array {
  const { module, sp, given, board, rs } = cx;
  if (sp.cells.length !== sp.w * sp.h)
    throw new Error("deal: a mend divides again on a board with holes");
  const tier = cx.hide.lowest;
  /** The edges the ladder leaves undecided on answer `g`'s board, every
   * clue shown, but those inside a region it has closed. */
  const undecided = (g: Int16Array): number[] => {
    const b = board(module.deriveClues(g, sp, {}, given));
    const got = solveBoard(module, b, tier);
    if (got.verdict === "solved") return [];
    const held = heldValues(module, b, got.values);
    return sp.edges.filter((e) => held[e] === 0);
  };
  let parts = drawn;
  let g = wallsOf(sample, sp, parts);
  let open = undecided(g);
  const step = retryLimit(`fill: walls mend (${sp.w}x${sp.h})`);
  let fewest = open.length;
  let stalled = 0;
  while (open.length > 0) {
    step();
    const width =
      NARROWEST + (Math.floor(stalled++ / WIDEN_AFTER) % (WIDEST - NARROWEST + 1));
    const e = open[randomUpto(rs, open.length)];
    const ids = [
      ...new Set([parts[sp.edgeEnds[2 * e]], parts[sp.edgeEnds[2 * e + 1]]]),
    ];
    for (let n = ids.length; n < width; n++) {
      const beside = regionsBeside(sp, parts, ids);
      if (beside.length === 0) break;
      ids.push(beside[randomUpto(rs, beside.length)]);
    }
    const next = parts.slice();
    if (!redivide(sp, next, ids, rs)) continue;
    const nextG = wallsOf(sample, sp, next);
    // The same division, drawn again.
    if (nextG.every((v, i) => v === g[i])) continue;
    const nextOpen = undecided(nextG);
    const worse = randomUpto(rs, WORSE_ONE_IN) === 0 ? WORSE_BY : 0;
    if (nextOpen.length > open.length + worse) continue;
    parts = next;
    g = nextG;
    open = nextOpen;
    if (open.length < fewest) {
      fewest = open.length;
      stalled = 0;
    }
  }
  return g;
}
