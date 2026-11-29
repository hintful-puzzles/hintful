/** The finished board of a planning game, from one source, which its Solve and
 * its planner both read. */

import type { GridSpace } from "../solve/describe-runtime.ts";
import {
  type Layers,
  moveEffect,
  type PositionRules,
} from "../solve/position-runtime.ts";
import type { PositionBoard, PositionModule, PositionState } from "./board.ts";
import type { Across, Tree } from "./network.ts";
import { networkTree, parityAllows, reachOfMoves } from "./network-finish.ts";
import { placedBoard } from "./place.ts";

/** Where a game's finished board comes from. */
export interface Finished<S> {
  /** Whether `finish` states it, so that no other board is finished. */
  readonly stated: boolean;
  /** The finished board of the game `s` is in, whose deal gave `aux` where it
   * was dealt here, or `null` where there is none to be found. */
  of(s: S, aux?: string): Layers | null;
}

/** The one board `finish` states, or `null` where none is compiled. */
export function statedFinish<P extends Layers, B>(
  { finishedLayers }: Pick<PositionModule<P, never, B, never>, "finishedLayers">,
  spaceOf: (s: PositionState<P, B>) => GridSpace,
): Finished<PositionState<P, B>> | null {
  return finishedLayers === undefined
    ? null
    : {
        stated: true,
        of: (s) => finishedLayers(spaceOf(s), s.board.dealt, s.board.variations),
      };
}

/**
 * The tree the deal grew, where `aux` is one that finishes the board, and
 * otherwise one found from the position it was dealt in. That one is kept, so
 * a game has one goal throughout and searches for it once.
 */
export function grownFinish<P extends Layers, M, B>(
  { wires, across }: Pick<Tree, "wires" | "across">,
  rulesOf: (s: PositionState<P, B>) => PositionRules<P, M>,
): Finished<PositionState<P, B>> {
  type State = PositionState<P, B>;
  const found = new WeakMap<PositionBoard<B>, { readonly tree: P | null }>();

  const find = (s: State): P | null => {
    const rules = rulesOf(s);
    const { board, start } = s;
    const from = start[wires] as Int32Array;
    // The compiler holds each move to do the same on every position.
    const srcs = rules
      .moves(start)
      .map((m) => moveEffect(rules, [wires], from.length, m, wires).src);
    const reach = reachOfMoves(srcs, from.length);
    const table = (board.dealt as Readonly<Record<string, Across>>)[across];
    const on = (tree: Int32Array): P => ({ ...start, [wires]: tree });
    const tree = networkTree(
      from,
      table,
      reach.moves,
      board,
      (t) => parityAllows(reach, from, t) && rules.finished(on(t)),
    );
    return tree === null ? null : on(tree);
  };

  return {
    stated: false,
    of(s, aux) {
      const grown =
        aux === undefined
          ? null
          : placedBoard(wires, rulesOf(s), s.position, aux.split(",").map(Number), {});
      if (grown !== null) return grown;
      const had = found.get(s.board);
      if (had !== undefined) return had.tree;
      const tree = find(s);
      found.set(s.board, { tree });
      return tree;
    },
  };
}
