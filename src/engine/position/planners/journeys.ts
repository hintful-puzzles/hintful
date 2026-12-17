/**
 * The planner `journeys`: a shortest line of journeys, and what each is for,
 * read off the line itself. A journey makes room for the first later one that
 * could not be made with the cells it leaves still filled. A shortest line
 * has no journey that makes room for nothing, but the main piece's: it could
 * be left out.
 */

import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import { type CarryingMove, type Journey, reachOf } from "../journey.ts";
import type { Planned } from "../planners.ts";

/** The journeys the planner plans: of the pieces `journeys` takes, until the
 * piece numbered `main` finishes the board. A search keeps at most `budget`
 * positions. */
export interface JourneysMove {
  readonly journeys: CarryingMove;
  readonly main: number;
  readonly budget: number;
}

/** The cells of the piece on `first`. */
const cellsOf = (layer: Layers[string], first: number): number[] =>
  Array.from(layer, (_, c) => c).filter((c) => layer[c] === layer[first]);

/**
 * The journeys of `line`, up to the main piece's next, with what each is for.
 * `positions[i]` is the position before journey `i`, and the last is where
 * the line ends.
 */
export function journeyChain<P extends Layers, M extends { readonly move: string }>(
  { journeys, main }: JourneysMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  positions: readonly P[],
  line: readonly Journey[],
): Planned<Journey, "journeys">[] {
  const { pieces } = journeys;

  /** Whether journey `j` can be made with `filled` under another piece. */
  const madeWith = (j: number, filled: readonly number[]): boolean => {
    const p = positions[j];
    const layer = p[pieces].slice();
    const other = Math.max(...layer) + 1;
    for (const c of filled) if (layer[c] === 0) layer[c] = other;
    // Only the one layer differs, and it is of the same kind.
    const blocked = { ...p, [pieces]: layer } as P;
    return reachOf(journeys, rules, sp, blocked, line[j].hold).has(line[j].to);
  };

  const factsOf = (i: number): Planned<Journey, "journeys">["facts"] => {
    const { hold, to } = line[i];
    const left = line.length - i - 1;
    const lands = cellsOf(positions[i + 1][pieces], to);
    const alone = { left, lands, onward: false, waits: hold };
    if (positions[i][pieces][hold] === main) return alone;
    // Those it still covers are under it until it goes on again.
    const filled = cellsOf(positions[i][pieces], hold);
    for (let j = i + 1; j < line.length; j++) {
      if (line[j].hold === to) return { ...alone, onward: true };
      if (madeWith(j, filled)) continue;
      // Where the piece that waits stands now, before its own journeys here.
      let waits = line[j].hold;
      for (let k = j - 1; k > i; k--) if (line[k].to === waits) waits = line[k].hold;
      return { ...alone, waits };
    }
    throw new Error(`${journeys.carries}: a planned journey makes room for nothing`);
  };

  const next = line.findIndex(({ hold }, i) => positions[i][pieces][hold] === main);
  return line.slice(0, next + 1).map((move, i) => ({ move, facts: factsOf(i) }));
}
