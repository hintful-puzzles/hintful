/** A planning game's start dealt at random: each cell a value within bounds. */

import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";
import { boundsOf, type StartKind } from "./start.ts";

/** The start a deal makes at random: each cell of `random` a value from the
 * least to the most its bounds give, and each layer of `zero` 0, a count of
 * the board where it is `board`. */
export interface RandomStart {
  readonly random: string;
  readonly zero: readonly { readonly layer: string; readonly board: boolean }[];
}

/** An unfinished position `start` deals at random on a board of `size` cells,
 * each value of `random` from `least` to `most`, the cells in reading order. */
function randomStart<P extends Layers, M>(
  start: RandomStart,
  [least, most]: readonly [number, number],
  rules: PositionRules<P, M>,
  size: number,
  rng: RandomState,
): P {
  const attempt = retryLimit("position: an unfinished random start");
  for (;;) {
    attempt();
    const values = new Int32Array(size);
    for (let c = 0; c < size; c++)
      values[c] = least + randomUpto(rng, most - least + 1);
    const p: Record<string, Int32Array | Float64Array> = { [start.random]: values };
    for (const { layer, board } of start.zero)
      p[layer] = board ? new Float64Array(1) : new Int32Array(size);
    if (!rules.finished(p as P)) return p as P;
  }
}

export const randomKind: StartKind<RandomStart> = {
  deal(start, d) {
    const bounds = boundsOf(d, start.random, "dealt at random");
    const { p, rng } = d;
    return { position: randomStart(start, bounds, d.rulesWith(), p.w * p.h, rng) };
  },
  room: null,
  tiers: null,
  finish: null,
};
