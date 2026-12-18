/**
 * A count of what a deal's draws came to, for the census of a generator being
 * written (`npm run deal-walk` with its cells named) and for the tests' count
 * of what a file deals while it loads (`dealt.ts`).
 */

import {
  type DealListener,
  listenToDeals,
  type MendEnd,
} from "../contract/deal-census.ts";

export interface DealCensus {
  /** The tries of each retry guard, by its label, in the order the guards
   * first tried: so the first is the deal's outermost loop. */
  readonly tries: Map<string, number>;
  /** The draws thrown away, by the stage that threw each away, in the order
   * the stages first did. */
  readonly rejected: Map<string, number>;
  /** Each mend, in the order made. */
  readonly mends: MendEnd[];
}

export function newDealCensus(): DealCensus {
  return { tries: new Map(), rejected: new Map(), mends: [] };
}

function countingInto(census: DealCensus): DealListener {
  const add = (to: Map<string, number>, key: string) =>
    void to.set(key, (to.get(key) ?? 0) + 1);
  return {
    tried: (label) => add(census.tries, label),
    rejected: (stage) => add(census.rejected, stage),
    mended: (end) => void census.mends.push(end),
  };
}

/**
 * Counts into `into` from now on. For a span no callback encloses: the test
 * setup counts what a test file deals while it loads. Returns what puts the
 * counting back where it went before.
 */
export function takeCensusInto(into: DealCensus): () => void {
  const before = listenToDeals(countingInto(into));
  return () => void listenToDeals(before);
}

/** Run `deal`, counting into `into` what it drew. */
export function takingCensus<T>(into: DealCensus, deal: () => T): T {
  const stop = takeCensusInto(into);
  try {
    return deal();
  } finally {
    stop();
  }
}
