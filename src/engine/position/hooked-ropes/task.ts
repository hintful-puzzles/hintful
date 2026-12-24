/**
 * What a board of hooked ropes asks of the player, which no move changes:
 * whether its ropes are to be taken out or their ends brought home, each to one
 * of its rope's two sockets, and which ends cannot be moved. The sockets are the
 * idea of phone games ("Plug Em All"), the fixed ends that of Rollic's Twisted
 * Tangle.
 */

import type { HookedBoard } from "./board.ts";
import type { EndMove } from "./moves.ts";

/** By hole, the rope it is a socket of, or -1 for a plain hole. */
export type Homes = readonly number[];

export interface RopeTask {
  /** Where the ends are to be brought, or `null` where the ropes are to be taken
   * out. */
  readonly homes: Homes | null;
  /** By rope, its end that cannot be moved, or `null`. */
  readonly fixed: readonly (0 | 1 | null)[];
}

/** Every rope taken out, every end free to move. */
export const TAKE_OUT: RopeTask = { homes: null, fixed: [] };

/** Whether `move` is of an end that can be moved. */
export const mayMove = (
  { fixed }: RopeTask,
  { rope, end }: Pick<EndMove, "rope" | "end">,
): boolean => fixed[rope] !== end;

/** How many ends of `board` are in no socket of their own rope. */
export const awayFrom = (board: HookedBoard, homes: Homes): number =>
  board.ropes.reduce(
    (n, r, a) => n + (r?.ends ?? []).filter((s) => homes[s] !== a).length,
    0,
  );

/** Whether two ropes of `board` cross anywhere. */
export const entangled = ({ crossings }: HookedBoard): boolean =>
  crossings.some(({ a, b }) => a !== b);

/** Whether `board` is finished. */
export const finishedBy = ({ homes }: RopeTask, board: HookedBoard): boolean =>
  homes === null
    ? board.ropes.every((r) => r === null)
    : !entangled(board) && awayFrom(board, homes) === 0;
