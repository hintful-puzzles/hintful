/**
 * Where a deal says what its draws came to: each retry guard's tries, each
 * draw thrown away by the stage that threw it away, and how each mend of a
 * division ended.
 *
 * Only the saying is here. Nothing the app runs listens: a test or the deal
 * walk does (`testing/deal-census.ts`), and in every deal the app makes each
 * call is one test of a `null`.
 */

/** How a mend that came right ends. */
export const MENDED = "mended";

/** How one mend of a division ended (`mend-division.ts`). */
export interface MendEnd {
  /** {@link MENDED}, or why it gave up. */
  readonly why: string;
  /** The fewest squares the judge's deductions left open on the way. */
  readonly open: number;
  /** The squares of the board. */
  readonly cells: number;
}

/** What hears a deal's draws. */
export interface DealListener {
  tried(label: string): void;
  rejected(stage: string): void;
  mended(end: MendEnd): void;
}

/** Who hears the deal under way, or `null`. A variable of the module and not
 * a parameter of the deal: the calls are made from every stage and retry loop
 * of every generator, none of which reads it, so threading it would add a
 * parameter to all of them for a listener the app never has. One a thread, as
 * a generator owns its thread until it returns. */
let listener: DealListener | null = null;

/** Have `to` hear the deals from now on, or nobody; returns who heard them
 * before. */
export function listenToDeals(to: DealListener | null): DealListener | null {
  const before = listener;
  listener = to;
  return before;
}

/** A retry guard tried once (`retry-limit.ts`). */
export function countTry(label: string): void {
  listener?.tried(label);
}

/**
 * A draw was thrown away at `stage`, which names it for a person reading the
 * census: `"fill: a part under 3 cells"`. Returns `null`, so a draw that
 * comes to nothing says why in its return:
 *
 * ```ts
 * if (tooSmall) return drawRejected("fill: a part under 3 cells");
 * ```
 */
export function drawRejected(stage: string): null {
  listener?.rejected(stage);
  return null;
}

/** A mend ended (`mend-division.ts`). */
export function countMend(end: MendEnd): void {
  listener?.mended(end);
}
