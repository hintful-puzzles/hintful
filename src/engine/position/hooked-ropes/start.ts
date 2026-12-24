/** A start of hooked ropes: which ends cannot be moved, and then the board, its
 * ropes to be taken out (`deal.ts`) or their ends brought home
 * (`plugs-deal.ts`). */

import { shuffle } from "../../board/shuffle.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import { type HookedDeal, hookedStart } from "./deal.ts";
import { hookedLayers, type RopeLayers, taskLayers } from "./layers.ts";
import { pluggedStart } from "./plugs-deal.ts";
import type { RopeTask } from "./task.ts";

/** The start a description deals: the layers its ID's `ropes` segment writes,
 * as many ropes as the pegs' most value halved, and where ends may be fixed,
 * the setting that says so with the share of the ropes each of its choices
 * fixes an end of. */
export interface Ropes extends Pick<RopeLayers, "tangle" | "homes" | "fixed"> {
  readonly ropes: string;
  readonly fixes?: { readonly by: string; readonly shares: readonly number[] };
}

/** What a start is asked for. */
export interface RopesAsked extends HookedDeal {
  /** Whether the ropes' ends are to be brought home. */
  readonly homes: boolean;
  /** The share of the ropes that have an end that cannot be moved. */
  readonly fixed: number;
}

/** One end of each of `share` of `n` ropes, at random. */
function fixedEnds(n: number, share: number, rng: RandomState): RopeTask["fixed"] {
  const fixed = Array.from({ length: n }, (): 0 | 1 | null => null);
  const count = Math.round(share * n);
  // A board with none is dealt as one was before there were any.
  if (count === 0) return fixed;
  const ropes = fixed.map((_, a) => a);
  shuffle(ropes, rng);
  for (const a of ropes.slice(0, count)) fixed[a] = randomUpto(rng, 2) === 0 ? 0 : 1;
  return fixed;
}

/** The position a start as `asked` for leaves, in the layers `start` names. */
export function ropesStart(start: Ropes, asked: RopesAsked, rng: RandomState): Layers {
  const fixed = fixedEnds(asked.ropes, asked.fixed, rng);
  const { board, task } = asked.homes
    ? pluggedStart(asked, fixed, rng)
    : { board: hookedStart(asked, rng, fixed), task: { homes: null, fixed } };
  const { peg, tangle } = hookedLayers(board);
  return {
    [start.ropes]: peg,
    [start.tangle]: tangle,
    ...taskLayers(start, board, task),
  };
}
