/**
 * Pieces that are paths. Each of a path's cells but its head holds the way to
 * the next, so its cells have an order. It leaves the board whole or not at
 * all.
 */

import { DESC_MALFORMED, DESC_TOO_LONG } from "../contract/desc-error.ts";
import { isDigit } from "../game-id/decimal.ts";
import type { DescReader } from "../game-id/desc-reader.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** The layers of a board's paths. */
export interface PathLayers {
  /** The path's number on each of its cells, 0 where there is none. */
  readonly paths: string;
  /** The way from each cell to the path's next, 1 up, 2 down, 3 left and 4
   * right, or the way its head points; 0 where there is no path. */
  readonly way: string;
  /** 1 on each path's last cell. */
  readonly head: string;
}

/** The letter of each way, from 1; a head's is its capital. */
const WAYS = "udlr";

/** The cell one step along `way` from `c`, or `null` off the grid. */
function nextCell(c: number, way: number, w: number, size: number): number | null {
  const x = (c % w) + (way === 3 ? -1 : way === 4 ? 1 : 0);
  const next = c + (way === 1 ? -w : way === 2 ? w : way === 3 ? -1 : 1);
  return x < 0 || x >= w || next < 0 || next >= size ? null : next;
}

/** A letter for each cell of a path, and a number for a run of empty cells,
 * in reading order. */
export function writePaths({ paths, way, head }: PathLayers, position: Layers): string {
  const layer = position[paths];
  let out = "";
  for (let c = 0; c < layer.length; ) {
    if (layer[c] !== 0) {
      const letter = WAYS[position[way][c] - 1];
      out += position[head][c] === 1 ? letter.toUpperCase() : letter;
      c++;
      continue;
    }
    const start = c;
    while (c < layer.length && layer[c] === 0) c++;
    out += c - start;
  }
  return out;
}

/** Reads what {@link writePaths} writes, and refuses cells that are not all on
 * paths of two or more. The paths are numbered as their heads come. */
export function readPaths(
  r: DescReader,
  { paths, way, head }: PathLayers,
  w: number,
  size: number,
): Record<string, Int32Array> {
  const numbers = new Int32Array(size);
  const ways = new Int32Array(size);
  const heads = new Int32Array(size);
  for (let c = 0; c < size; ) {
    if (r.peekIs(isDigit)) {
      c += r.int(1, size);
      if (c > size) r.fail(DESC_TOO_LONG);
      continue;
    }
    const letter = r.char((l) => WAYS.includes(l.toLowerCase()));
    const lower = letter.toLowerCase();
    ways[c] = WAYS.indexOf(lower) + 1;
    heads[c] = letter === lower ? 0 : 1;
    c++;
  }

  // The cell each cell is led to from.
  const before = new Map<number, number>();
  for (let c = 0; c < size; c++) {
    if (ways[c] === 0 || heads[c] === 1) continue;
    const next = nextCell(c, ways[c], w, size);
    if (next === null || ways[next] === 0) r.fail(DESC_MALFORMED);
    before.set(next, c);
  }
  let count = 0;
  for (let c = 0; c < size; c++) {
    if (heads[c] === 0) continue;
    if (!before.has(c)) r.fail(DESC_MALFORMED);
    count++;
    for (let at: number | null = c; at !== null; at = before.get(at) ?? null)
      numbers[at] = count;
  }
  // No head is at the end of a loop, so nothing has numbered one. Nor has
  // anything numbered a cell whose next is led to from a later cell too, as
  // only the later one is kept.
  if (ways.some((v, c) => v !== 0 && numbers[c] === 0)) r.fail(DESC_MALFORMED);
  return { [paths]: numbers, [way]: ways, [head]: heads };
}

/** Whether `after` is `before`, or `before` with every cell of one path
 * emptied, in each of the paths' layers. */
export function leavesWhole(
  { paths, way, head }: PathLayers,
  before: Layers,
  after: Layers,
): boolean {
  const numbers = before[paths];
  const left = numbers.find((path, c) => after[paths][c] !== path) ?? 0;
  return [paths, way, head].every((layer) =>
    before[layer].every(
      (v: number, c: number) =>
        after[layer][c] === (left !== 0 && numbers[c] === left ? 0 : v),
    ),
  );
}
