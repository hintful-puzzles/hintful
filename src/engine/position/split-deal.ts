/** A planning game's start of numbers that merge back into one: a full board
 * made by splitting one number in two again and again, kept where the planner
 * `merges` finds one way to finish it, at the difficulty asked for. */

import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/** The start a deal splits: the layer `split`, no number of it past `most`.
 * A tier is how many merges have to be looked ahead for: `ahead` holds the most
 * at each tier but the last, which has no most. */
export interface Split {
  readonly split: string;
  readonly most: number;
  readonly ahead: readonly number[];
}

/** What the deal asks of the planner about a board. */
export interface SplitJudge {
  /** Whether it can be finished in one way. */
  oneWay(values: Float64Array): boolean;
  /** How many merges have to be looked ahead for, or null where the hint
   * leaves one unsettled. */
  lookedAhead(values: Float64Array): number | null;
}

/** The first tier whose most is no fewer than `n` merges looked ahead for. */
export function splitTier({ ahead }: Pick<Split, "ahead">, n: number): number {
  const tier = ahead.findIndex((most) => n <= most);
  return tier < 0 ? ahead.length : tier;
}

/** A full `w` by `h` board, by splitting: a number halves into itself and an
 * empty square beside it, each such split as likely as another. The smallest
 * number on it is 1. */
export function splitBoard(w: number, h: number, rng: RandomState): Float64Array {
  const cells = new Float64Array(w * h);
  const beside = (c: number): number[] => {
    const x = c % w;
    const out: number[] = [];
    if (c >= w) out.push(c - w);
    if (x > 0) out.push(c - 1);
    if (x < w - 1) out.push(c + 1);
    if (c < w * (h - 1)) out.push(c + w);
    return out;
  };
  cells[randomUpto(rng, w * h)] = 1;
  for (let empty = w * h - 1; empty > 0; empty--) {
    const splits: (readonly [number, number])[] = [];
    for (let c = 0; c < cells.length; c++)
      if (cells[c] > 0)
        for (const d of beside(c)) if (cells[d] === 0) splits.push([c, d]);
    const [c, d] = splits[randomUpto(rng, splits.length)];
    // Only what the numbers are to each other matters, so where a 1 would
    // halve, all of them double.
    if (cells[c] === 1) for (let i = 0; i < cells.length; i++) cells[i] *= 2;
    cells[c] /= 2;
    cells[d] = cells[c];
  }
  return cells;
}

/** The numbers of a board `start` deals at `tier`, as `judge` holds it. */
export function splitStart(
  start: Split,
  w: number,
  h: number,
  tier: number,
  judge: SplitJudge,
  rng: RandomState,
): Float64Array {
  const attempt = retryLimit("position: a split board of one way at its tier");
  for (;;) {
    attempt();
    const values = splitBoard(w, h, rng);
    if (values.some((v) => v > start.most)) {
      drawRejected("position: a number past the most");
      continue;
    }
    if (!judge.oneWay(values)) {
      drawRejected("position: a split board of several ways");
      continue;
    }
    const n = judge.lookedAhead(values);
    if (n !== null && splitTier(start, n) === tier) return values;
    drawRejected("position: a split board of another tier");
  }
}
