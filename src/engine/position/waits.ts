/**
 * A player's marks on a board of paths, each saying that one path waits on
 * another: that the other is on its way out. A mark can be made whether or not
 * it is so, so making one tells the player nothing about the board. A pull of
 * a marked path takes out every path joined to it by marks, in their order.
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

/** A pull of a path with marks: the paths joined to it by `waits`, in either
 * direction, in an order every mark agrees with, each after the paths it
 * waits on. Where marks close a circle, `order` holds the paths that can go
 * before it, and `circle` is a path of it, which snags. */
export interface Chain {
  readonly order: readonly number[];
  readonly circle: number | null;
}

/** The chain a pull of `path` takes out. Of the paths its marks let go next,
 * one that `leaves` once the paths before it are `gone` goes before one that
 * would snag, since marks need not name every path in a way out; among
 * those, `path` goes where it is one, and else the lowest numbered. The
 * circle's path is the first a walk from the lowest numbered path left meets
 * twice, so one board's chain is always the same. */
export function chainOf(
  waits: readonly Wait[],
  path: number,
  leaves: (p: number, gone: readonly number[]) => boolean = () => true,
): Chain {
  const joined = new Set([path]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const { wait, on } of waits)
      if (joined.has(wait) !== joined.has(on)) {
        joined.add(wait).add(on);
        grew = true;
      }
  }
  const marks = waits.filter((m) => joined.has(m.wait));
  const left = new Set(joined);
  const order: number[] = [];
  const blocked = (p: number): boolean =>
    marks.some((m) => m.wait === p && left.has(m.on));
  for (;;) {
    const ready = [...left].filter((p) => !blocked(p));
    if (ready.length === 0) break;
    const free = ready.filter((p) => leaves(p, order));
    const among = free.length > 0 ? free : ready;
    const next = among.includes(path) ? path : Math.min(...among);
    order.push(next);
    left.delete(next);
  }
  if (left.size === 0) return { order, circle: null };
  // Every path left waits on another left, so a walk along what each waits on
  // comes back to a path it has met, which is on a circle.
  const met = new Set<number>();
  let at = Math.min(...left);
  while (!met.has(at)) {
    met.add(at);
    const from = at;
    at = Math.min(
      ...marks.filter((m) => m.wait === from && left.has(m.on)).map((m) => m.on),
    );
  }
  return { order, circle: at };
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
