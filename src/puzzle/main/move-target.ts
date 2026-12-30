import type { MovesReadout } from "../../engine/contract/types.ts";

/** The moves a board was finished in, against its target: a sentence's end,
 * after how or when it was finished. */
export function movesAgainstTarget({ count, target, called }: MovesReadout): string {
  const [one, many] = called;
  const made = `${count} ${count === 1 ? one : many}`;
  const { moves, proved } = target;
  // A proved minimum is never beaten.
  if (proved)
    return count <= moves
      ? `${made}, the fewest possible`
      : `${made}, where the fewest is ${moves}`;
  const past = count - moves;
  if (past === 0) return `${made}, right on par`;
  return `${made}, ${Math.abs(past)} ${past < 0 ? "under" : "over"} par`;
}
