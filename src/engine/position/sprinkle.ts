/** A planning game's start sprinkled: counts of each value shuffled onto the
 * cells of a layer, or spread evenly over the classes of tile a solid rests
 * on, a token set down on one of them, and then, where the deal says so, one
 * more value on the cells where the rest of the board lets it be, kept only
 * where those cells reach every part of the board. */

import { shuffle } from "../board/shuffle.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import { describedSpace, type GridSpace } from "../solve/describe-runtime.ts";
import type { Layers } from "../solve/position-runtime.ts";
import { tileClasses } from "./rolls.ts";
import type { StartKind } from "./start.ts";

/** The start a deal sprinkles. `counts` says how many cells of `layer` hold
 * each of its values, the rest holding 0, shuffled over the board, or where
 * it is `spread`, each count's share over each class of tile; the layer
 * `once` has its 1 on one of the cells `on` holds of; and then, where there
 * is a `fill`, `count` cells that `where` holds of, and that still hold 0,
 * are given `value`. A board is dealt again unless there are enough such
 * cells and no cell is more than `near` cells away from one, a step to any
 * of the eight neighbors counting one; every `patience` boards dealt again,
 * `near` is one more. Any layer over the faces starts at 0. */
export interface Sprinkle<P extends Layers, B> {
  readonly sprinkle: string;
  counts(sp: GridSpace, dealt: B): readonly (readonly [number, number])[];
  readonly spread: boolean;
  /** The layers over the faces, each 0 on every face. */
  faces(dealt: B): Readonly<Record<string, Int32Array>>;
  readonly once: {
    readonly layer: string;
    on(p: P, sp: GridSpace, dealt: B): readonly number[];
  };
  readonly fill: {
    readonly value: number;
    count(sp: GridSpace, dealt: B): number;
    where(p: P, sp: GridSpace, dealt: B): readonly number[];
    readonly near: number;
    readonly patience: number;
  } | null;
  /** What a board with too few cells for the counts, or none left over
   * for the token, is too small to place, and what the Custom form says of
   * it, where the counts may outgrow a board. */
  readonly room: {
    readonly counts: string;
    readonly once: string;
    readonly doc: string;
  } | null;
}

/** Each tile's class, from 0 to below `count`: the classes of tile a solid
 * rests on, which a spread sprinkle shares its counts over. */
export interface TileClasses {
  readonly of: readonly number[];
  readonly count: number;
}

/** The cells of each class, in order. */
const classCells = ({ of, count }: TileClasses): number[][] => {
  const cells: number[][] = Array.from({ length: count }, () => []);
  of.forEach((k, c) => {
    cells[k].push(c);
  });
  return cells;
};

/** Each class's share of a count: the count spread evenly over them. */
function shareOf(count: number, classes: number): number {
  if (count % classes !== 0)
    throw new Error(`position: ${count} spread unevenly over ${classes} classes`);
  return count / classes;
}

/** What board `sp` has no room to place of what `start` sprinkles, in its
 * words, or `null` where it has, or the deal says nothing of its room. */
export function sprinkleRoom<P extends Layers, B>(
  start: Sprinkle<P, B>,
  sp: GridSpace,
  dealt: B,
  classes: TileClasses | null,
): string | null {
  const { room } = start;
  if (room === null) return null;
  const counts = start.counts(sp, dealt);
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  const size = sp.w * sp.h;
  if (start.spread) {
    if (classes === null)
      throw new Error("position: a spread sprinkle, and no classes");
    const need = counts.reduce(
      (sum, [, count]) => sum + shareOf(count, classes.count),
      0,
    );
    if (classCells(classes).some((cells) => cells.length < need)) return room.counts;
  } else if (total > size) return room.counts;
  return total >= size ? room.once : null;
}

/** The most steps, to any of the eight neighbors, from any of the cells of a
 * `w` by `h` grid to the nearest of `from`. */
export function farthest(w: number, h: number, from: readonly number[]): number {
  const steps = new Int32Array(w * h).fill(-1);
  const queue = [...from];
  for (const c of from) steps[c] = 0;
  let most = 0;
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    most = Math.max(most, steps[c]);
    const x = c % w;
    const y = Math.floor(c / w);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [x2, y2] = [x + dx, y + dy];
        if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
        const next = y2 * w + x2;
        if (steps[next] >= 0) continue;
        steps[next] = steps[c] + 1;
        queue.push(next);
      }
  }
  return steps.includes(-1) ? Number.POSITIVE_INFINITY : most;
}

/** Each of `counts`' values on as many of `size` cells, the rest 0, in a
 * random order. */
function shuffledCounts(
  counts: readonly (readonly [number, number])[],
  size: number,
  rng: RandomState,
): Int32Array {
  const values = new Int32Array(size);
  let at = 0;
  for (const [value, count] of counts) {
    values.fill(value, at, at + count);
    at += count;
  }
  const order = Array.from({ length: size }, (_, c) => values[c]);
  shuffle(order, rng);
  values.set(order);
  return values;
}

/** Each of `counts`' values spread over the classes `groups`: each class's
 * cells, in a random order, take its share of each count in turn. */
function spreadCounts(
  counts: readonly (readonly [number, number])[],
  groups: readonly (readonly number[])[],
  size: number,
  rng: RandomState,
): Int32Array {
  const values = new Int32Array(size);
  for (const cells of groups) {
    const order = [...cells];
    shuffle(order, rng);
    let at = 0;
    for (const [value, count] of counts) {
      const share = shareOf(count, groups.length);
      if (at + share > order.length)
        throw new Error("position: more cells counted than a class has");
      for (const c of order.slice(at, at + share)) values[c] = value;
      at += share;
    }
  }
  return values;
}

/** A position `start` sprinkles on the grid `sp`. */
export function sprinkled<P extends Layers, B>(
  start: Sprinkle<P, B>,
  sp: GridSpace,
  dealt: B,
  rng: RandomState,
  classes: TileClasses | null = null,
): P {
  const { w, h } = sp;
  const size = w * h;
  const counts = start.counts(sp, dealt);
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  if (total > size) throw new Error("position: more cells counted than the board has");
  if (start.spread && classes === null)
    throw new Error("position: a spread sprinkle, and no classes");
  const groups = start.spread && classes !== null ? classCells(classes) : null;
  const { fill } = start;
  const want = fill === null ? 0 : fill.count(sp, dealt);
  let near = fill?.near ?? 0;
  let rejected = 0;
  const attempt = retryLimit(`position: a sprinkled board (${w}x${h})`);
  for (;;) {
    attempt();
    const values =
      groups === null
        ? shuffledCounts(counts, size, rng)
        : spreadCounts(counts, groups, size, rng);
    const token = new Int32Array(size);
    const p = {
      [start.sprinkle]: values,
      [start.once.layer]: token,
      ...start.faces(dealt),
    } as unknown as P;
    const homes = start.once.on(p, sp, dealt);
    if (homes.length === 0) continue;
    token[homes[randomUpto(rng, homes.length)]] = 1;
    if (fill === null) return p;

    const open = fill.where(p, sp, dealt).filter((c) => values[c] === 0);
    if (open.length < want) continue;
    if (farthest(w, h, open) > near) {
      if (++rejected === fill.patience) {
        near++;
        rejected = 0;
      }
      continue;
    }
    shuffle(open, rng);
    for (const c of open.slice(0, want)) values[c] = fill.value;
    return p;
  }
}

export const sprinkleKind: StartKind<Sprinkle<Layers, object>> = {
  deal: (start, { module, p, sp, dealt, rng }) => ({
    position: sprinkled(start, sp, dealt, rng, tileClasses(module.play, p)),
  }),
  room: (start, { play, units }) =>
    start.room === null
      ? null
      : {
          doc: start.room.doc,
          refusal: (p) =>
            sprinkleRoom(
              start,
              describedSpace(units, p.w, p.h),
              { ...p.sizes },
              tileClasses(play, p),
            ),
        },
  tiers: null,
  finish: null,
};
