/** How an edit's lists are written into a board's layers, for the edit and for
 * a mode's own fields of one (`state.ts`). */

/** `c`, which must index one of `count` places. On an answer on the edges a
 * value's index is an edge's, and a mark's still a square's. */
export function indexOf(c: number, count: number): number {
  if (!Number.isInteger(c) || c < 0 || c >= count)
    throw new Error(`edit: no cell ${c}`);
  return c;
}

/** A copy of one of the board's layers with each `[place, value]` of
 * `pairs` written in, each value passing `check`. A board without the layer
 * takes no write. */
export function edited(
  layer: Int32Array,
  pairs: readonly number[],
  lacks: string,
  check?: (v: number) => void,
): Int32Array;
export function edited(
  layer: Uint8Array,
  pairs: readonly number[],
  lacks: string,
  check?: (v: number) => void,
): Uint8Array;
export function edited(
  layer: Uint8Array | null,
  pairs: readonly number[],
  lacks: string,
  check?: (v: number) => void,
): Uint8Array | null;
export function edited(
  layer: Int32Array | Uint8Array | null,
  pairs: readonly number[],
  lacks: string,
  check: (v: number) => void = () => {},
): Int32Array | Uint8Array | null {
  const copy = layer?.slice() ?? null;
  for (let i = 0; i < pairs.length; i += 2) {
    if (copy === null) throw new Error(`edit: the board ${lacks}`);
    check(pairs[i + 1]);
    copy[indexOf(pairs[i], copy.length)] = pairs[i + 1];
  }
  return copy;
}
