/**
 * A player's marks between pieces, each saying that one piece waits on
 * another: that the other blocks it, as the description's `play.waits.blocks`
 * says. A piece is a path of a grid or a place of a list. A mark can be made
 * whether or not it is so, so making one tells the player nothing about the
 * board. A pull of a marked piece takes out every piece joined to it by
 * marks, in their order.
 */

import type { MarkKind } from "../contract/hint-words.ts";
import type { Layers } from "../solve/position-runtime.ts";
import type { PathLayers } from "./paths.ts";

/** The pieces a player marks between, each numbered from 1, a number it
 * keeps for as long as it is on the board. */
export interface WaitPieces {
  /** The number of the piece on cell `c`, 0 where there is none. */
  at(position: Layers, c: number): number;
  /** Each piece on the board by its number, at the cell it is pressed at
   * and what blocks it is read from, in the order of those cells. */
  keys(position: Layers): ReadonlyMap<number, number>;
  /** The first cell of piece `n`, which a press anywhere on it is, or -1
   * where it has left. */
  first(position: Layers, n: number): number;
}

/** The cells of `layer` at which `keyed` holds, each with its piece. */
function keysWhere(
  layer: ArrayLike<number>,
  at: (c: number) => number,
  keyed: (c: number) => boolean,
): ReadonlyMap<number, number> {
  const keys = new Map<number, number>();
  for (let c = 0; c < layer.length; c++) if (keyed(c)) keys.set(at(c), c);
  return keys;
}

/** The paths of `layers` as pieces, each keyed by its head. */
export const pathPieces = ({ paths, head }: PathLayers): WaitPieces => ({
  at: (position, c) => position[paths][c],
  keys: (position) =>
    keysWhere(
      position[paths],
      (c) => position[paths][c],
      (c) => position[head][c] === 1,
    ),
  first: (position, n) => (n === 0 ? -1 : position[paths].indexOf(n)),
});

/** The places of a list as pieces, place `c` numbered `c + 1` while the
 * layer `present` is not 0 on it. Numbers start at 1, as 0 is no piece. */
export const placePieces = (present: string): WaitPieces => ({
  at: (position, c) => (position[present][c] === 0 ? 0 : c + 1),
  keys: (position) =>
    keysWhere(
      position[present],
      (c) => c + 1,
      (c) => position[present][c] !== 0,
    ),
  first: (position, n) =>
    n >= 1 && n <= position[present].length && position[present][n - 1] !== 0
      ? n - 1
      : -1,
});

/** The piece numbered `wait` waits on the one numbered `on`. As a move, it
 * makes the mark, or takes it off where it is there. */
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

/** `waits` after the move `m`, or `null` where it is not between two pieces
 * of the board. They are kept in order, so boards with the same marks are
 * equal whatever order the marks were made in. */
export function toggleWait(
  pieces: WaitPieces,
  position: Layers,
  waits: readonly Wait[],
  { wait, on }: Wait,
): readonly Wait[] | null {
  const keys = pieces.keys(position);
  if (wait === on || !keys.has(wait) || !keys.has(on)) return null;
  const m = { wait, on };
  return waits.some((other) => same(other, m))
    ? waits.filter((other) => !same(other, m))
    : [...waits, m].sort((a, b) => a.wait - b.wait || a.on - b.on);
}

/** Those of `waits` whose two pieces are both still on the board. */
export function waitsLeft(
  pieces: WaitPieces,
  position: Layers,
  waits: readonly Wait[],
): readonly Wait[] {
  const keys = pieces.keys(position);
  return waits.filter((m) => keys.has(m.wait) && keys.has(m.on));
}

/** A pull of a piece with marks: the pieces joined to it by `waits`, in either
 * direction, in an order every mark agrees with, each after the pieces it
 * waits on. Where marks close a circle, `order` holds the pieces that can go
 * before it, and `circle` is a piece of it, which snags. */
export interface Chain {
  readonly order: readonly number[];
  readonly circle: number | null;
}

/** The chain a pull of `piece` takes out. Of the pieces its marks let go next,
 * one that `leaves` once the pieces before it are `gone` goes before one that
 * would snag, since marks need not name every piece in what blocks it; among
 * those, `piece` goes where it is one, and else the lowest numbered. The
 * circle's piece is the first a walk from the lowest numbered piece left meets
 * twice, so one board's chain is always the same. */
export function chainOf(
  waits: readonly Wait[],
  piece: number,
  leaves: (p: number, gone: readonly number[]) => boolean = () => true,
): Chain {
  const joined = new Set([piece]);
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
    const next = among.includes(piece) ? piece : Math.min(...among);
    order.push(next);
    left.delete(next);
  }
  if (left.size === 0) return { order, circle: null };
  // Every piece left waits on another left, so a walk along what each waits on
  // comes back to a piece it has met, which is on a circle.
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

/** Those of `waits` whose second piece does not block the first, where
 * `blockers` gives the cells of what blocks the piece keyed at a cell. */
export function falseWaits(
  pieces: WaitPieces,
  position: Layers,
  waits: readonly Wait[],
  blockers: (key: number) => readonly number[],
): readonly Wait[] {
  const keys = pieces.keys(position);
  const keyOf = (n: number): number => {
    const key = keys.get(n);
    // A mark goes with either of its pieces.
    if (key === undefined) throw new Error(`position: a mark on piece ${n}, gone`);
    return key;
  };
  return waits.filter(
    ({ wait, on }) => !blockers(keyOf(wait)).some((c) => pieces.at(position, c) === on),
  );
}
