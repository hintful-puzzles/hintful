/**
 * A value an edge holds alone among the edges at its two squares
 * (`play.alone`, a domino): what placing it does to the edges round it, what
 * else may be placed there, and what an open edge beside one reads as.
 */

import type { GridSpace } from "../solve/describe-runtime.ts";

/** The edges at either square of edge `e`, but `e`. */
function edgesBeside(sp: GridSpace, e: number): number[] {
  const out: number[] = [];
  for (const c of [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]]) {
    const x = c % sp.w;
    for (const n of [
      c - sp.w,
      x > 0 ? c - 1 : -1,
      x < sp.w - 1 ? c + 1 : -1,
      c + sp.w,
    ]) {
      const f = n >= 0 && n < sp.cells.length ? sp.edgeOf(c, n) : -1;
      if (f >= 0 && f !== e) out.push(f);
    }
  }
  return out;
}

/** Per square, 1 where an edge of `values` holding `alone` is at it. */
function held(sp: GridSpace, values: ArrayLike<number>, alone: number): Uint8Array {
  const out = new Uint8Array(sp.cells.length);
  for (const e of sp.edges)
    if (values[e] === alone) {
      out[sp.edgeEnds[2 * e]] = 1;
      out[sp.edgeEnds[2 * e + 1]] = 1;
    }
  return out;
}

/** Whether edge `e` has a square among those `taken`. */
const touches = (sp: GridSpace, taken: Uint8Array, e: number): boolean =>
  taken[sp.edgeEnds[2 * e]] === 1 || taken[sp.edgeEnds[2 * e + 1]] === 1;

/** Whether a square of edge `e` holds `alone`, on `e` or another. */
export function besideAlone(
  sp: GridSpace,
  values: ArrayLike<number>,
  alone: number,
  e: number,
): boolean {
  return values[e] === alone || edgesBeside(sp, e).some((f) => values[f] === alone);
}

/** `values` with each open edge at a square holding `alone` read as `blank`;
 * `values` itself where none is. */
export function readBeside<G extends Uint8Array | Int8Array | Int16Array>(
  sp: GridSpace,
  values: G,
  alone: number,
  blank: number,
): G | Int16Array {
  if (!values.includes(0)) return values;
  const taken = held(sp, values, alone);
  let out: Int16Array | null = null;
  for (const e of sp.edges)
    if (values[e] === 0 && touches(sp, taken, e)) {
      out ??= Int16Array.from(values);
      out[e] = blank;
    }
  return out ?? values;
}

/** Empties, in `values`, every other edge at the squares of edge `e`, which
 * `alone` was just placed on. */
export function emptyBeside(sp: GridSpace, values: Int16Array, e: number): void {
  for (const f of edgesBeside(sp, e)) values[f] = 0;
}

/** Empties, in `values`, every other value on an edge at a square holding
 * `alone`: what an edit that writes a whole answer leaves beside one. */
export function emptyRuledBeside(
  sp: GridSpace,
  values: Int16Array,
  alone: number,
): void {
  const taken = held(sp, values, alone);
  for (const e of sp.edges)
    if (values[e] !== alone && touches(sp, taken, e)) values[e] = 0;
}
