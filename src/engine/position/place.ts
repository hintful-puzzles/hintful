/** A Solve that puts every piece in its finished place as one move, in a game
 * whose moves only permute its pieces: its line of moves may be long, slow to
 * plan or not found. */

import type { Layers, PositionRules } from "../solve/position-runtime.ts";

/** The whole layer of pieces, as they are placed: a list, as a save holds
 * it. */
export interface Placing {
  readonly place: readonly number[];
}

/** `p` with `place` as its layer `pieces` and its other layers as `finished`
 * has them, where it does, or `null` where that does not hold
 * the same pieces, or the rules do not call it finished. No moves are shown to
 * reach it. A save's moves are read as they come, so `place` may be
 * anything. */
export function placedBoard<P extends Layers, M>(
  pieces: string,
  rules: PositionRules<P, M>,
  p: P,
  place: unknown,
  finished: Layers,
): P | null {
  if (!Array.isArray(place)) return null;
  const had = p[pieces].slice().sort();
  const has = [...place].sort((a, b) => a - b);
  // Equal to the layer's own values, so each is a number too.
  if (has.length !== had.length || has.some((v, i) => v !== had[i])) return null;
  const placed: P = { ...p, ...finished, [pieces]: Int32Array.from(place) };
  return rules.finished(placed) ? placed : null;
}
