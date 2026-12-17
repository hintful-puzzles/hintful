/**
 * The planner `follows`: from a path the player's marks say is waited on, to
 * the nearest path on its way out, and so on to one with none there, which
 * leaves. Each link of that chain is a mark the player can make.
 */

import { GAME_OVER, PUZZLE_NOT_REASONABLE } from "../../contract/hint-refusal.ts";
import type { MarkKind } from "../../contract/hint-words.ts";
import { click, drag } from "../../input/hint-gesture.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PathLayers } from "../paths.ts";
import type { Planned } from "../planners.ts";
import type { Wait } from "../waits.ts";
import { WAIT } from "../waits.ts";
import { type Builder, cellOf, type Waiting } from "./planner.ts";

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
function followWaits<M>(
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

/** The mark that the path `ring` is on waits on the one on `on`. */
function waitOf<S extends { readonly position: Layers }>(
  waiting: Waiting<S>,
  s: S,
  [from]: readonly number[],
  on: number,
): Wait {
  const numbers = s.position[waiting.paths.paths];
  const m = { wait: numbers[from], on: numbers[on] };
  if (!m.wait || !m.on || m.wait === m.on)
    throw new Error("position: a step marks a wait that is not between two paths");
  return m;
}

export const followsPlanner: Builder<FollowsMove> = (cx, { follows: name, head }) => {
  const { waiting } = cx;
  if (waiting === null) throw new Error("position: follows, and no paths' way out");
  const { paths, outOf } = waiting;
  return {
    plan(s) {
      const rules = cx.rulesOf(s);
      if (rules.lost(s.position)) return { ok: false, error: GAME_OVER };
      const leave = (from: number) => {
        const found = rules
          .moves(s.position)
          .find((m) => m.move === name && cellOf(m, head) === from);
        if (found === undefined)
          throw new Error(`position: nothing is on the way out, and no ${name}`);
        return found;
      };
      return (
        followWaits(
          paths,
          s.position,
          s.waits,
          s.board.w,
          (from) => outOf(s, from),
          leave,
        ) ?? {
          ok: false,
          error: PUZZLE_NOT_REASONABLE,
        }
      );
    },
    marked: {
      kind: WAIT as MarkKind<unknown>,
      of: (s, ring, c) => waitOf(waiting, s, ring, c),
    },
    // A drag makes a mark whatever path the player has picked.
    gesture({ middle, tap }, s, m) {
      if ("move" in m) return [click(middle(cellOf(m, tap())))];
      if (!("wait" in m)) throw new Error("position: a hint makes one mark or one tap");
      const on = (path: number) => middle(s.position[paths.paths].indexOf(path));
      return [drag(on(m.wait), on(m.on))];
    },
  };
};
