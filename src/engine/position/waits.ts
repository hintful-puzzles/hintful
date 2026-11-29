/**
 * A player's marks on a board of paths, each saying that one path waits on
 * another: that the other is on its way out. A mark can be made whether or not
 * it is so, so making one tells the player nothing about the board.
 */

import type { MarkKind } from "../contract/hint-words.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PathLayers } from "./paths.ts";

/** The path numbered `wait` waits on the one numbered `on`. As a move, it
 * makes the mark, or takes it off where it is there. A path keeps its number
 * for as long as it is on the board. */
export interface Wait {
  readonly wait: number;
  readonly on: number;
}

/** A mark as a hint's words name it, whether or not the player has made it. */
export const WAIT: MarkKind<Wait> = {
  name: "wait",
  key: ({ wait, on }) => `${wait}>${on}`,
};

const same = (a: Wait, b: Wait): boolean => a.wait === b.wait && a.on === b.on;

/** `waits` after the move `m`, or `null` where it is not between two paths of
 * the board. They are kept in order, so boards with the same marks are equal
 * whatever order the marks were made in. */
export function toggleWait(
  { paths }: PathLayers,
  position: Layers,
  waits: readonly Wait[],
  { wait, on }: Wait,
): readonly Wait[] | null {
  const numbers = position[paths];
  const isPath = (n: number): boolean => n !== 0 && numbers.includes(n);
  if (wait === on || !isPath(wait) || !isPath(on)) return null;
  const m = { wait, on };
  return waits.some((other) => same(other, m))
    ? waits.filter((other) => !same(other, m))
    : [...waits, m].sort((a, b) => a.wait - b.wait || a.on - b.on);
}

/** Those of `waits` whose two paths are both still on the board. */
export function waitsLeft(
  { paths }: PathLayers,
  position: Layers,
  waits: readonly Wait[],
): readonly Wait[] {
  const on = new Set<number>(position[paths]);
  return waits.filter((m) => on.has(m.wait) && on.has(m.on));
}

/** Those of `waits` whose second path is not on the first one's way out, which
 * `outOf` gives for a head's cell. */
export function falseWaits(
  { paths, head }: PathLayers,
  position: Layers,
  waits: readonly Wait[],
  outOf: (head: number) => readonly number[],
): readonly Wait[] {
  const numbers = position[paths];
  const headOf = (path: number): number =>
    numbers.findIndex((n: number, c: number) => n === path && position[head][c] === 1);
  return waits.filter(
    ({ wait, on }) => !outOf(headOf(wait)).some((c) => numbers[c] === on),
  );
}
