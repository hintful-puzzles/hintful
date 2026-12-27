/**
 * Several movers on squares with walls between some: a mover sent one of four
 * ways goes straight on until a wall or another mover stops it. The first is
 * the marked one, which is to come to rest on the goal, and the others are
 * told apart only by where they stand.
 *
 * A layer of walls holds, for each square, 1 where a wall is on its right side
 * and 2 more where one is below it.
 */

import { OCTANTS } from "../input/octants.ts";
import type { Layers } from "../solve/position-runtime.ts";

/** The four ways' steps, clockwise from up. */
export const WAYS = OCTANTS.filter((_, octant) => octant % 2 === 0);
export const WAY_NAMES = ["up", "right", "down", "left"] as const;

const WALL_RIGHT = 1;
const WALL_BELOW = 2;

const RIGHT = 1;
const DOWN = 2;
/** The way back from `way`. */
const back = (way: number): number => (way + 2) % WAYS.length;

export interface Floor {
  readonly w: number;
  readonly h: number;
  /** For each square and way, the square beside it, -1 at a wall or the
   * board's edge. */
  readonly next: Int16Array;
}

/** A floor with no walls but its edge. */
export function openFloor(w: number, h: number): Floor {
  const next = new Int16Array(w * h * WAYS.length);
  for (let c = 0; c < w * h; c++)
    WAYS.forEach(({ x: dx, y: dy }, way) => {
      const x = (c % w) + dx;
      const y = Math.floor(c / w) + dy;
      const on = x >= 0 && y >= 0 && x < w && y < h;
      next[c * WAYS.length + way] = on ? y * w + x : -1;
    });
  return { w, h, next };
}

/** The square beside `c` on its side `way`, -1 where a wall or the edge is. */
export const beside = ({ next }: Floor, c: number, way: number): number =>
  next[c * WAYS.length + way];

/** Puts a wall on side `way` of `c`, where the board goes on. */
export function putWall(floor: Floor, c: number, way: number): void {
  const o = beside(floor, c, way);
  if (o < 0) return;
  floor.next[c * WAYS.length + way] = -1;
  floor.next[o * WAYS.length + back(way)] = -1;
}

/** The floor whose walls are `walls`. */
export function floorOf(walls: ArrayLike<number>, w: number, h: number): Floor {
  const floor = openFloor(w, h);
  for (let c = 0; c < w * h; c++) {
    if (walls[c] & WALL_RIGHT) putWall(floor, c, RIGHT);
    if (walls[c] & WALL_BELOW) putWall(floor, c, DOWN);
  }
  return floor;
}

/** The layer of `floor`'s walls, the board's edge being none. */
export function wallsOf(floor: Floor): Int32Array {
  const { w, h } = floor;
  return Int32Array.from({ length: w * h }, (_, c) => {
    const right = c % w < w - 1 && beside(floor, c, RIGHT) < 0;
    const below = c < w * (h - 1) && beside(floor, c, DOWN) < 0;
    return (right ? WALL_RIGHT : 0) + (below ? WALL_BELOW : 0);
  });
}

/** The square each mover stands on, in the order of their values from 1. */
export function standingOf(layer: Layers[string]): number[] {
  const at: number[] = [];
  layer.forEach((v: number, c: number) => {
    if (v > 0) at[v - 1] = c;
  });
  return at;
}

/** Where a mover on `c` comes to rest sent `way`, the movers standing on `at`:
 * `c` itself where it cannot go. */
export function slideTo(
  floor: Floor,
  at: readonly number[],
  c: number,
  way: number,
): number {
  for (let here = c; ; ) {
    const n = beside(floor, here, way);
    if (n < 0 || at.includes(n)) return here;
    here = n;
  }
}

/** The way from `from` to `to`, two squares of one row or column. */
export function wayBetween(w: number, from: number, to: number): number {
  const dx = Math.sign((to % w) - (from % w));
  const dy = Math.sign(Math.floor(to / w) - Math.floor(from / w));
  return WAYS.findIndex(({ x, y }) => x === dx && y === dy);
}

/** One mover's slide: `mover` is its place in the order, 0 the marked one. */
export interface Slide {
  readonly mover: number;
  readonly way: number;
  readonly from: number;
  readonly to: number;
}

/** Every slide there is with the movers standing on `at`. */
export const slidesFrom = (floor: Floor, at: readonly number[]): Slide[] =>
  at.flatMap((from, mover) =>
    WAYS.map((_, way) => ({
      mover,
      way,
      from,
      to: slideTo(floor, at, from, way),
    })).filter((s) => s.to !== from),
  );

/** What a slide of a line is for, read back from the goal. `by` is the place
 * in the line of the later slide it is for. */
export type Purpose =
  /** It ends on the goal. */
  | { readonly kind: "goal" }
  /** It stands where that slide, another mover's, comes to a stop. */
  | { readonly kind: "stop"; readonly by: number }
  /** It leaves a square that slide crosses or lands on. */
  | { readonly kind: "clear"; readonly by: number }
  /** The same mover goes on with that slide. */
  | { readonly kind: "onward"; readonly by: number };

/** Whether `s` crosses or lands on `square`. */
function crosses(floor: Floor, s: Slide, square: number): boolean {
  for (let c = s.from; c !== s.to; ) {
    c = beside(floor, c, s.way);
    if (c === square) return true;
  }
  return false;
}

/**
 * What each slide of `line` is for, the last ending on the goal. On a line of
 * the fewest slides each is for something: one that stops no other, frees no
 * other's way and is its mover's last could be left out, and every slide after
 * it would go as before.
 */
export function purposesOf(floor: Floor, line: readonly Slide[]): Purpose[] {
  // Where each mover stood before the slides it is on, for the same thing.
  const stood = new Map<number, number>();
  return line.map((s, i): Purpose => {
    if (i === line.length - 1) return { kind: "goal" };
    const next = line.findIndex((o, j) => j > i && o.mover === s.mover);
    const until = next < 0 ? line.length : next;
    const began = stood.get(s.mover) ?? s.from;
    stood.delete(s.mover);
    const stopped = line.findIndex(
      (o, j) => j > i && j < until && beside(floor, o.to, o.way) === s.to,
    );
    if (stopped >= 0) return { kind: "stop", by: stopped };
    // Before its mover goes on, if it does: another is let past first. A mover
    // that only came into the way on this walk was not sent to clear it.
    const freed = line.findIndex(
      (o, j) =>
        j > i &&
        j < until &&
        crosses(floor, o, s.from) &&
        (next < 0 || crosses(floor, o, began)),
    );
    if (freed >= 0) return { kind: "clear", by: freed };
    if (next < 0) throw new Error("movers: a slide of a shortest line for nothing");
    stood.set(s.mover, began);
    return { kind: "onward", by: next };
  });
}

/** A walk: the slides one mover makes up to what they are for, by their places
 * in the line. */
export interface Walk {
  readonly slides: readonly number[];
  readonly purpose: Exclude<Purpose, { kind: "onward" }>;
}

/** The walks of `line`, in the order they end. */
export function walksOf(floor: Floor, line: readonly Slide[]): Walk[] {
  const open = new Map<number, number[]>();
  const walks: Walk[] = [];
  purposesOf(floor, line).forEach((purpose, i) => {
    const { mover } = line[i];
    const slides = [...(open.get(mover) ?? []), i];
    if (purpose.kind === "onward") {
      open.set(mover, slides);
      return;
    }
    open.delete(mover);
    walks.push({ slides, purpose });
  });
  return walks;
}

/** A place in the orders `byWalks` goes through: how many of its slides each
 * mover has made, and how the place was come to. */
interface Ordered {
  readonly made: readonly number[];
  readonly last: number;
  readonly before: Ordered | null;
}

/** `line` from `at` with its slides in the order that changes mover least, each
 * going as it did: slides that do not touch each other may be made in any
 * order, and a player follows one mover at a time. */
export function byWalks(
  floor: Floor,
  at: readonly number[],
  line: readonly Slide[],
): Slide[] {
  const own = at.map((_, mover) => line.filter((s) => s.mover === mover));
  const standing = (made: readonly number[]): number[] =>
    made.map((n, mover) => (n === 0 ? at[mover] : own[mover][n - 1].to));
  // The slide that ends on the goal stays the last.
  const ends = line[line.length - 1];
  const seen = new Set<string>();
  // The places a change of mover away are taken up once those come to without
  // one are done.
  let level: Ordered[] = [{ made: at.map(() => 0), last: -1, before: null }];
  while (level.length > 0) {
    const changed: Ordered[] = [];
    for (const place of level) {
      const { made, last } = place;
      const key = `${made} ${last}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (made.every((n, mover) => n === own[mover].length))
        return slidesTo(place, own);
      const now = standing(made);
      const left = line.length - made.reduce((a, n) => a + n, 0);
      own.forEach((slides, mover) => {
        const s = slides[made[mover]];
        if (s === undefined || (s === ends && left > 1)) return;
        if (slideTo(floor, now, s.from, s.way) !== s.to) return;
        const next = {
          made: made.with(mover, made[mover] + 1),
          last: mover,
          before: place,
        };
        (mover === last ? level : changed).push(next);
      });
    }
    level = changed;
  }
  throw new Error("movers: a line that does not go as it says");
}

/** The slides made on the way to `place`, each mover's its `own` in turn. */
function slidesTo(place: Ordered, own: readonly (readonly Slide[])[]): Slide[] {
  const out: Slide[] = [];
  for (let p = place; p.before !== null; p = p.before)
    out.unshift(own[p.last][p.before.made[p.last]]);
  return out;
}
