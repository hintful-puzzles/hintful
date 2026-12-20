/**
 * Pieces that are paths. Each of a path's cells but its head holds the way to
 * the next, so its cells have an order. It leaves the board whole or not at
 * all.
 */

import { DESC_MALFORMED, DESC_TOO_LONG } from "../contract/desc-error.ts";
import { isDigit } from "../game-id/decimal.ts";
import type { DescReader } from "../game-id/desc-reader.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";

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

/** The step each way takes, from 1; 0 takes none. */
export const WAY_STEPS = [
  { x: 0, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
] as const;

/** Cell `c` of a path as its letter, a capital where it is the head. */
export function pathLetter({ way, head }: PathLayers, position: Layers, c: number) {
  const letter = WAYS[position[way][c] - 1];
  return position[head][c] === 1 ? letter.toUpperCase() : letter;
}

/** Each path's cells by its number, from its tail to its head. */
export function pathCells(
  { paths, way, head }: PathLayers,
  position: Layers,
  w: number,
): ReadonlyMap<number, readonly number[]> {
  const numbers = position[paths];
  const before = new Map<number, number>();
  for (let c = 0; c < numbers.length; c++) {
    if (numbers[c] === 0 || position[head][c] === 1) continue;
    const next = nextCell(c, position[way][c], w, numbers.length);
    if (next !== null) before.set(next, c);
  }
  const out = new Map<number, readonly number[]>();
  for (let c = 0; c < numbers.length; c++) {
    if (position[head][c] !== 1) continue;
    const cells: number[] = [];
    for (let at: number | null = c; at !== null; at = before.get(at) ?? null)
      cells.push(at);
    out.set(numbers[c], cells.reverse());
  }
  return out;
}

/** The cell one step along `way` from `c`, or `null` off the grid. */
export function nextCell(
  c: number,
  way: number,
  w: number,
  size: number,
): number | null {
  const step = WAY_STEPS[way];
  const x = (c % w) + step.x;
  const next = c + step.y * w + step.x;
  return x < 0 || x >= w || next < 0 || next >= size ? null : next;
}

/** A letter for each cell of a path, and a number for a run of empty cells,
 * in reading order. */
export function writePaths(layers: PathLayers, position: Layers): string {
  const layer = position[layers.paths];
  let out = "";
  for (let c = 0; c < layer.length; ) {
    if (layer[c] !== 0) {
      out += pathLetter(layers, position, c);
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

/** How many paths are on the board: each has one head. */
export const pathsLeft = ({ head }: PathLayers, position: Layers): number =>
  position[head].filter((v: number) => v === 1).length;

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

/**
 * Moves named `leaves` that take every piece off from `start`, each legal when
 * it is made, or `null` where they come to a position that has none and is not
 * finished; `left` counts the pieces of a position. Each takes off any piece
 * that can leave, which is right only where a piece that has left never keeps
 * another from leaving. That any order then works is what goarrows notes of
 * its solver (`CREDITS.md`).
 */
export function leavingLine<P extends Layers, M extends { readonly move: string }>(
  leaves: string,
  left: (p: P) => number,
  rules: PositionRules<P, M>,
  start: P,
): readonly M[] | null {
  const line: M[] = [];
  let p = start;
  while (!rules.finished(p)) {
    const before = left(p);
    for (const m of rules.moves(p)) {
      if (m.move !== leaves || !rules.legal(p, m)) continue;
      p = rules.play(p, m);
      line.push(m);
    }
    if (left(p) === before) return null;
  }
  return line;
}
