/**
 * Dividing a few neighboring regions of a division again, for a generator
 * that mends a division where it fails and does not throw it away.
 *
 * A division is each cell's region, as a label that says only which cells
 * share one. A region divided again keeps its size.
 */

import { needAt } from "../contract/need.ts";
import { DX, DY, outOfBounds } from "../mechanics/border-grid.ts";
import { type RandomState, randomUpto } from "../random/index.ts";

/** The grid a division is of. */
export interface DivisionShape {
  w: number;
  h: number;
}

/** The cells across each edge of `i` that is not on the rim. */
export function adjacentCells(p: { w: number; h: number }, i: number): number[] {
  const out: number[] = [];
  const x = i % p.w;
  const y = Math.floor(i / p.w);
  for (let dir = 0; dir < 4; dir++) {
    const xx = x + DX[dir];
    const yy = y + DY[dir];
    if (!outOfBounds(xx, yy, p.w, p.h)) out.push(yy * p.w + xx);
  }
  return out;
}

/** Whether `cells` are one connected piece. */
function connected(p: DivisionShape, cells: number[]): boolean {
  const left = new Set(cells);
  const stack = [cells[0]];
  left.delete(cells[0]);
  for (let i = stack.pop(); i !== undefined; i = stack.pop()) {
    for (const j of adjacentCells(p, i)) if (left.delete(j)) stack.push(j);
  }
  return left.size === 0;
}

/** The tries at one piece before a re-division is given up. Most pieces
 * grown at random leave the rest in two parts. */
const PEEL_TRIES = 20;

/**
 * A connected piece of `size` cells of `pool`, grown at random from a random
 * cell, whose removal leaves the rest connected. Null if no try gave one.
 * `pool` is connected and holds more than `size` cells, so a piece short of
 * `size` always has a cell of the pool beside it.
 *
 * A `ringless` piece takes only a cell beside one of its own, so that no four
 * of its cells are a square and none go round a cell outside it: its cells
 * joined edge to edge are a tree. Such a piece can have nowhere to grow.
 */
function peel(
  p: DivisionShape,
  pool: number[],
  size: number,
  rng: RandomState,
  ringless: boolean,
): number[] | null {
  for (let tries = 0; tries < PEEL_TRIES; tries++) {
    const piece = new Set([pool[randomUpto(rng, pool.length)]]);
    for (let n = 1; n < size; n++) {
      // A cell beside two of the piece is listed twice, and so likelier.
      let beside = [...piece]
        .flatMap((i) => adjacentCells(p, i))
        .filter((j) => pool.includes(j) && !piece.has(j));
      if (ringless)
        beside = beside.filter((j) => beside.indexOf(j) === beside.lastIndexOf(j));
      if (beside.length === 0) break;
      piece.add(beside[randomUpto(rng, beside.length)]);
    }
    if (
      piece.size === size &&
      connected(
        p,
        pool.filter((i) => !piece.has(i)),
      )
    )
      return [...piece];
  }
  return null;
}

/**
 * Divide the cells of the regions `ids`, which are connected, among them
 * again at random, each region as many cells as it held. False if it could
 * not, with `regions` left part-written.
 * With `ringless`, every region but the last is grown as a tree; the last is
 * what the others leave, and may not be one.
 */
export function redivide(
  p: DivisionShape,
  regions: Int32Array,
  ids: readonly number[],
  rng: RandomState,
  ringless = false,
): boolean {
  let pool: number[] = [];
  const sizes = new Map(ids.map((id) => [id, 0]));
  regions.forEach((region, i) => {
    const n = sizes.get(region);
    if (n === undefined) return;
    pool.push(i);
    sizes.set(region, n + 1);
  });
  // The last region is what the others leave.
  for (const id of ids.slice(0, -1)) {
    const piece = peel(p, pool, needAt(sizes, id, "a size"), rng, ringless);
    if (piece === null) return false;
    for (const i of piece) regions[i] = id;
    pool = pool.filter((i) => !piece.includes(i));
  }
  for (const i of pool) regions[i] = ids[ids.length - 1];
  return true;
}

/** The regions with a cell beside one of `ids`, those apart. */
export function regionsBeside(
  p: DivisionShape,
  regions: Int32Array,
  ids: readonly number[],
): number[] {
  const beside = new Set<number>();
  regions.forEach((region, i) => {
    if (!ids.includes(region)) return;
    for (const j of adjacentCells(p, i))
      if (!ids.includes(regions[j])) beside.add(regions[j]);
  });
  return [...beside];
}

/**
 * The parts of `regions`, each `k` cells, that hold a ring, each once for
 * every join it has beyond a tree's: four cells in a square, or cells going
 * round one outside.
 */
function ringed(p: DivisionShape, regions: Int32Array, k: number): number[] {
  const joins = new Map<number, number>();
  regions.forEach((region, i) => {
    let n = joins.get(region) ?? 0;
    for (const j of adjacentCells(p, i)) if (regions[j] === region) n++;
    joins.set(region, n);
  });
  return [...joins].flatMap(([region, n]) =>
    new Array<number>(n / 2 - (k - 1)).fill(region),
  );
}

/** The regions divided again at a time to be rid of a ring. */
const RING_WIDTH = 3;

/**
 * The re-divisions tried before a division is given up for its rings.
 *
 * Measured on Separate 2026-10-10, no division of a board more than two wide
 * in up to eleven was given up at any size swept, one was at 3x12 in
 * twelves, and one in three at 3x13 in thirteens. Two rows are where it
 * fails: 150 of 190 at 2x12 in twelves.
 */
const ringSteps = (p: DivisionShape, k: number): number => 500 + (100 * p.w * p.h) / k;

/**
 * `regions`, a division into parts of `k` cells, with no ring in any part:
 * each part's cells joined edge to edge are a tree. Null if its rings could
 * not be got rid of.
 *
 * A division drawn at random has one in most parts of six or more, so a
 * ringed part is divided again with neighbors, each piece grown as a tree,
 * and the step is kept if it leaves no more rings than before (Separate's
 * generator).
 */
export function withoutRings(
  p: DivisionShape,
  regions: Int32Array,
  k: number,
  rng: RandomState,
): Int32Array | null {
  let at = regions;
  let rings = ringed(p, at, k);
  for (let steps = ringSteps(p, k); rings.length > 0; steps--) {
    if (steps <= 0) return null;
    const ids = [rings[randomUpto(rng, rings.length)]];
    for (let width = 1; width < RING_WIDTH; width++) {
      const beside = regionsBeside(p, at, ids);
      if (beside.length === 0) break;
      ids.push(beside[randomUpto(rng, beside.length)]);
    }
    const next = at.slice();
    if (!redivide(p, next, ids, rng, true)) continue;
    const nextRings = ringed(p, next, k);
    if (nextRings.length > rings.length) continue;
    at = next;
    rings = nextRings;
  }
  return at;
}

/** Whether no part of `regions`, each `k` cells, holds a ring. */
export const ringless = (p: DivisionShape, regions: Int32Array, k: number): boolean =>
  ringed(p, regions, k).length === 0;
