/** A planning game's start arranged at random: values each once, in any order
 * that can be finished. */

import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { RandomState } from "../random/index.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import type { StartKind } from "./start.ts";

/** The start a deal arranges: the values of layer `arrange`, the position's
 * only one, from `from` up, in a random order. Where it is `broken`, two random cells of
 * `swaps` are exchanged, which mends it. */
export interface Arrange<P extends Layers, B> {
  readonly arrange: string;
  readonly from: number;
  broken(p: P, sp: GridSpace, dealt: B): boolean;
  swaps(p: P, sp: GridSpace, dealt: B): number[];
}

/** An unfinished position `start` arranges on a board of `size` cells, whose
 * values the compiler holds to be that many from `start.from`, each once. */
export function arranged<P extends Layers, M, B>(
  start: Arrange<P, B>,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  dealt: B,
  size: number,
  rng: RandomState,
): P {
  const order = Array.from({ length: size }, (_, i) => start.from + i);
  const attempt = retryLimit("position: an unfinished arrangement");
  for (;;) {
    attempt();
    shuffle(order, rng);
    const values = Int32Array.from(order);
    // The compiler holds an arranged game to have this layer alone.
    const p = { [start.arrange]: values } as unknown as P;
    if (start.broken(p, sp, dealt)) {
      const cells = start.swaps(p, sp, dealt);
      if (cells.length < 2) throw new Error("position: no two cells to swap");
      shuffle(cells, rng);
      const [a, b] = cells;
      [values[a], values[b]] = [values[b], values[a]];
      if (start.broken(p, sp, dealt))
        throw new Error(`position: a swap of ${a} and ${b} mends nothing`);
    }
    if (!rules.finished(p)) return p;
  }
}

export const arrangeKind: StartKind<Arrange<Layers, object>> = {
  deal: (start, { p, sp, dealt, rng, rulesWith }) => ({
    position: arranged(start, rulesWith(), sp, dealt, p.w * p.h, rng),
  }),
  room: null,
  tiers: null,
  finish: null,
};
