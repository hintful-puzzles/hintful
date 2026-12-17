/**
 * The planner `follows`: from a path the player's marks say is waited on, to
 * the nearest path on its way out, and so on to one with none there, which
 * leaves. Each link of that chain is a mark the player can make.
 */

import type { Layers } from "../../solve/position-runtime.ts";
import type { PathLayers } from "../paths.ts";
import type { Planned } from "../planners.ts";
import type { Wait } from "../waits.ts";

/** The move the planner ends with, which takes off the path whose head its
 * binder `head` is. */
export interface FollowsMove {
  readonly follows: string;
  readonly head: string;
}

/**
 * The marks still to make from the first path `waits` says is waited on, then
 * the move `leave` gives for the head the chain ends at. With no mark to go on
 * from, the one move of a path that can leave, or `null` where none can.
 * `outOf` gives the way out of the path whose head is on a cell.
 *
 * Every mark it makes is a link of the chain it is on. So asked again part of
 * the way, whichever mark is then first, it goes on along the same chain.
 */
export function followWaits<M>(
  { paths, head }: PathLayers,
  position: Layers,
  waits: readonly Wait[],
  w: number,
  outOf: (head: number) => readonly number[],
  leave: (head: number) => M,
): readonly Planned<M | Wait, "follows">[] | null {
  const numbers = position[paths];
  const heads = Array.from(numbers, (_, c) => c).filter((c) => position[head][c] === 1);

  /** The nearest cell on the way out from `from` that a path is on. */
  const nearest = (from: number): number | null => {
    const far = (c: number): number =>
      Math.abs((c % w) - (from % w)) +
      Math.abs(Math.floor(c / w) - Math.floor(from / w));
    return outOf(from)
      .filter((c) => numbers[c] !== 0)
      .reduce<number | null>(
        (best, c) => (best === null || far(c) < far(best) ? c : best),
        null,
      );
  };
  const headOf = (path: number): number => {
    const found = heads.find((c) => numbers[c] === path);
    if (found === undefined) throw new Error(`position: path ${path} has no head`);
    return found;
  };

  const start =
    waits.length > 0 ? headOf(waits[0].on) : heads.find((c) => nearest(c) === null);
  if (start === undefined) return null;

  const plan: Planned<M | Wait, "follows">[] = [];
  const seen = new Set<number>();
  for (let from = start; ; ) {
    // No board loads that has a circle by its moves.
    if (seen.has(from))
      throw new Error("position: paths wait on each other in a circle");
    seen.add(from);
    const on = nearest(from);
    if (on === null) {
      plan.push({ move: leave(from), facts: { head: from, on: from } });
      return plan;
    }
    const mark: Wait = { wait: numbers[from], on: numbers[on] };
    if (!waits.some((m) => m.wait === mark.wait && m.on === mark.on))
      plan.push({ move: mark, facts: { head: from, on } });
    from = headOf(mark.on);
  }
}
