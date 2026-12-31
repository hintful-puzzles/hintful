/**
 * What the compiled rules alone say of a board of pieces, position by whole
 * position: what `position/journey-search.ts`, which asks them only of a piece
 * alone, is compared with. Slow, so it is for small boards.
 */

import { type CarryingMove, type Journey, reachOf } from "../position/journey.ts";
import { journeySearch } from "../position/journey-search.ts";
import type { Layers, PositionRules } from "../position/position-runtime.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";

/** What a search established: the fewest journeys that finish the board,
 * `null` where none do, whether playing them finishes it, and how many
 * positions journeys reach from it, finished ones gone on from as any other. */
export interface Searched {
  readonly fewest: number | null;
  readonly finishes: boolean;
  readonly positions: number;
}

/** A position, its pieces of one shape alike but for `main`. */
const keyOf = (layer: Layers[string], main: number): string => {
  const pieces = Array.from(layer);
  return pieces
    .map((v) => (v === 0 ? "." : `${v === main ? "m" : ""}${pieces.indexOf(v)}`))
    .join();
};

/** The search's answers, its line played by the rules. */
export function bySearch<P extends Layers, M extends { readonly move: string }>(
  how: CarryingMove,
  main: number,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  start: P,
): Searched {
  const budget = Number.POSITIVE_INFINITY;
  const found = journeySearch(how, main, rules, sp, start).fewest(start, { budget });
  const endless = { ...rules, finished: () => false };
  const all = journeySearch(how, main, endless, sp, start).fewest(start, { budget });
  const line: readonly Journey[] = found.kind === "found" ? found.line : [];
  let p: P | null = start;
  for (const { hold, to } of line)
    p = p && (reachOf(how, rules, sp, p, hold).get(to) ?? null);
  return {
    fewest: found.kind === "found" ? line.length : null,
    finishes: p !== null && rules.finished(p),
    positions: all.positions,
  };
}

/** The rules' answers, every piece taken to every place it reaches. */
export function byRules<P extends Layers, M extends { readonly move: string }>(
  how: CarryingMove,
  main: number,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  start: P,
): Searched {
  const seen = new Map([[keyOf(start[how.pieces], main), { p: start, depth: 0 }]]);
  let fewest: number | null = null;
  // A map lists what is added to it while it is read, so this is the queue.
  for (const { p, depth } of seen.values()) {
    if (fewest === null && rules.finished(p)) fewest = depth;
    for (const hold of sp.cells)
      for (const next of reachOf(how, rules, sp, p, hold).values()) {
        const key = keyOf(next[how.pieces], main);
        if (!seen.has(key)) seen.set(key, { p: next, depth: depth + 1 });
      }
  }
  return { fewest, finishes: fewest !== null, positions: seen.size };
}
