/** Boards of hooked ropes for tests, written as an ID writes them. */

import type { Point } from "../contract/types.ts";
import {
  bendPoint,
  crossed,
  type HookedBoard,
  type Rope,
} from "../position/hooked-ropes/board.ts";
import { straightRopes } from "../position/hooked-ropes/deal.ts";
import { socketGrid } from "../position/hooked-ropes/layers.ts";
import { endMoves, moveEnd } from "../position/hooked-ropes/moves.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/** Ropes on a grid `w` by `h`, each its two sockets and its bends in holes,
 * `over` saying of each crossing in order (`crossed`) whether the first of
 * its two lies over. */
export function ropeBoard(
  w: number,
  h: number,
  ropes: readonly (readonly [number, number, ...Point[]] | null)[],
  over: string,
): HookedBoard {
  const sockets = socketGrid(w, w * h);
  const laid = ropes.map((r, a): Rope | null => {
    if (r === null) return null;
    const [p, q, ...bends] = r;
    return { ends: [p, q], bends: bends.map((b) => bendPoint(a, b)) };
  });
  const at = crossed(sockets, laid);
  if (at.length !== over.length)
    throw new Error(`ropes cross at ${at.length} places, not ${over.length}`);
  return {
    sockets,
    ropes: laid,
    crossings: at.map((c, i) => ({ ...c, over: over[i] === "1" })),
  };
}

/** `board` after a move at random that it allows, or itself where the one
 * drawn is refused. */
export function randomlyMoved(board: HookedBoard, rng: RandomState): HookedBoard {
  const moves = endMoves(board);
  if (moves.length === 0) return board;
  const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
  return typeof after === "string" ? board : after;
}

/** A tangle to draw, write or play on, no puzzle: straight ropes after a few
 * moves each at random. A deal looks for hooks that block each other, which
 * costs seconds and which such a test asks nothing of. */
export function anyTangle(
  w: number,
  h: number,
  ropes: number,
  rng: RandomState,
): HookedBoard {
  let board = straightRopes({ w, h, ropes }, rng);
  for (let k = 0; k < 3 * ropes; k++) board = randomlyMoved(board, rng);
  return board;
}
