/**
 * The searches over boards of movers (`movers.ts`), each position a number: a
 * digit for the marked mover's square and one for each other's, those in
 * order, since only the marked one is told from the rest.
 *
 * The fewest slides to one goal are found by A*, by a floor under what is
 * left: the slides the marked mover would need if it could stop wherever it
 * liked. That floor is Michael Fogleman's, from his solver of the board game
 * this kind of puzzle comes from (https://github.com/fogleman/Ricochet), none
 * of whose code is used.
 */

import { BucketQueue } from "../board/bucket-queue.ts";
import {
  beside,
  type Floor,
  type Slide,
  slidesFrom,
  slideTo,
  WAYS,
  wayBetween,
} from "./movers.ts";
import type { SearchOutcome } from "./search/search-outcome.ts";

/** The floor under the slides that bring the marked mover from each square to
 * `goal`, -1 where none could. */
function floorTo(floor: Floor, goal: number): Int16Array {
  const far = new Int16Array(floor.w * floor.h).fill(-1);
  far[goal] = 0;
  const queue = [goal];
  for (const c of queue)
    for (let way = 0; way < WAYS.length; way++)
      for (let n = beside(floor, c, way); n >= 0; n = beside(floor, n, way)) {
        if (far[n] >= 0) continue;
        far[n] = far[c] + 1;
        queue.push(n);
      }
  return far;
}

/** Numbers by the positions they are the number of, by open addressing: a
 * search lists hundreds of thousands. */
class Listing {
  private slots = new Int32Array(1 << 12).fill(-1);
  private keys = new Float64Array(1 << 11);
  /** The place each position was come from, -1 for the start. */
  private from = new Int32Array(1 << 11);
  private made = new Uint8Array(1 << 11);
  size = 0;

  private slotOf(key: number): number {
    const mask = this.slots.length - 1;
    // Both halves of a key past 32 bits.
    const folded = (key ^ Math.floor(key / 0x100000000)) >>> 0;
    let slot = (Math.imul(folded, 0x9e3779b1) >>> 7) & mask;
    while (this.slots[slot] >= 0 && this.keys[this.slots[slot]] !== key)
      slot = (slot + 1) & mask;
    return slot;
  }

  private grow(): void {
    const { keys, from, made } = this;
    this.keys = new Float64Array(keys.length * 2);
    this.keys.set(keys);
    this.from = new Int32Array(keys.length * 2);
    this.from.set(from);
    this.made = new Uint8Array(keys.length * 2);
    this.made.set(made);
    this.slots = new Int32Array(this.slots.length * 2).fill(-1);
    for (let i = 0; i < this.size; i++) this.slots[this.slotOf(this.keys[i])] = i;
  }

  /** Lists `key`, come to from place `from` by `made` slides: its place, or -1
   * where it was listed by as few. */
  add(key: number, from: number, made: number): number {
    const slot = this.slotOf(key);
    let i = this.slots[slot];
    if (i >= 0 && this.made[i] <= made) return -1;
    if (i < 0) {
      i = this.size;
      this.slots[slot] = i;
      this.keys[i] = key;
      this.size++;
    }
    this.from[i] = from;
    this.made[i] = made;
    if (this.size === this.keys.length) this.grow();
    return i;
  }

  keyAt = (i: number): number => this.keys[i];
  fromAt = (i: number): number => this.from[i];
  madeAt = (i: number): number => this.made[i];
}

/** How a position is numbered on a board of `cells` squares. */
function numbering(cells: number, movers: number) {
  return {
    /** The number of `at`, whose movers after the first are put in order. */
    of(at: number[]): number {
      // Few enough that an insertion sort in place is quickest.
      for (let i = 2; i < at.length; i++)
        for (let j = i; j > 1 && at[j] < at[j - 1]; j--)
          [at[j], at[j - 1]] = [at[j - 1], at[j]];
      let key = 0;
      for (const c of at) key = key * cells + c;
      return key;
    },
    read(key: number, into: number[]): void {
      let left = key;
      for (let i = movers - 1; i >= 0; i--) {
        into[i] = left % cells;
        left = Math.floor(left / cells);
      }
    },
  };
}

/** Calls `on` with each position a slide on from `now`: the mover sent, the
 * square it comes to rest on, and where the movers then stand. */
function eachSlide(
  floor: Floor,
  now: readonly number[],
  on: (mover: number, to: number, then: number[]) => void,
): void {
  for (let mover = 0; mover < now.length; mover++)
    for (let way = 0; way < WAYS.length; way++) {
      const to = slideTo(floor, now, now[mover], way);
      if (to === now[mover]) continue;
      const then = [...now];
      then[mover] = to;
      on(mover, to, then);
    }
}

/** The slides from `at` that pass through the positions listed up to place
 * `last`, each mover known again by where it stands. */
function lineOf(
  list: Listing,
  read: (key: number, into: number[]) => void,
  { w }: Floor,
  at: readonly number[],
  last: number,
): Slide[] {
  const places: number[] = [];
  for (let i = last; i >= 0; i = list.fromAt(i)) places.unshift(i);
  const now = [...at];
  const then: number[] = new Array(at.length);
  return places.slice(1).map((i) => {
    read(list.keyAt(i), then);
    const mover = now[0] !== then[0] ? 0 : now.findIndex((c) => !then.includes(c));
    const from = now[mover];
    const to = mover === 0 ? then[0] : (then.find((c) => !now.includes(c)) ?? from);
    now[mover] = to;
    return { mover, way: wayBetween(w, from, to), from, to };
  });
}

/** The fewest slides that bring the marked mover from `at` to rest on `goal`,
 * a proof that none do, or neither once `budget` positions are listed. */
export function fewestSlides(
  floor: Floor,
  at: readonly number[],
  goal: number,
  budget: number,
): { readonly outcome: SearchOutcome<Slide>; readonly listed: number } {
  const left = floorTo(floor, goal);
  const { of, read } = numbering(floor.w * floor.h, at.length);
  const list = new Listing();
  const queue = new BucketQueue<number>();
  const said = (outcome: SearchOutcome<Slide>) => ({ outcome, listed: list.size });
  if (left[at[0]] < 0) return said({ kind: "lost" });
  queue.push(left[at[0]], list.add(of([...at]), -1, 0));
  // One put in twice, come to again by fewer slides, is taken up once.
  const taken = new Set<number>();
  const now: number[] = new Array(at.length);
  for (let i = queue.pop(); i !== null; i = queue.pop()) {
    if (taken.has(i)) continue;
    taken.add(i);
    read(list.keyAt(i), now);
    if (now[0] === goal)
      return said({ kind: "found", line: lineOf(list, read, floor, at, i) });
    if (list.size > budget) return said({ kind: "out-of-reach" });
    const made = list.madeAt(i) + 1;
    eachSlide(floor, now, (_mover, _to, then) => {
      const more = left[then[0]];
      const place = more < 0 ? -1 : list.add(of(then), i, made);
      if (place >= 0) queue.push(made + more, place);
    });
  }
  return said({ kind: "lost" });
}

/** The fewest slides that bring the marked mover to rest on each square, up to
 * `deepest`, and -1 on the others: one search for every goal there could be. */
export function slidesToEach(
  floor: Floor,
  at: readonly number[],
  deepest: number,
): Int8Array {
  const far = new Int8Array(floor.w * floor.h).fill(-1);
  const { of, read } = numbering(floor.w * floor.h, at.length);
  const list = new Listing();
  far[at[0]] = 0;
  list.add(of([...at]), -1, 0);
  const now: number[] = new Array(at.length);
  // Places are listed in the order of the slides they take.
  for (let i = 0; i < list.size && list.madeAt(i) < deepest; i++) {
    read(list.keyAt(i), now);
    const made = list.madeAt(i) + 1;
    eachSlide(floor, now, (mover, to, then) => {
      if (list.add(of(then), i, made) >= 0 && mover === 0 && far[to] < 0)
        far[to] = made;
    });
  }
  return far;
}

/** Every line of exactly `length` slides, the fewest there are, that brings the
 * marked mover from `at` to `goal`; or the first `most` of them found. */
export function everyLine(
  floor: Floor,
  at: readonly number[],
  goal: number,
  length: number,
  most: number,
): Slide[][] {
  const floorLeft = floorTo(floor, goal);
  const lines: Slide[][] = [];
  const line: Slide[] = [];
  /** The slides left with which each position was seen to lead nowhere. */
  const dead = new Map<number, number>();
  const { of } = numbering(floor.w * floor.h, at.length);
  const from = (now: readonly number[]): boolean => {
    if (now[0] === goal) {
      lines.push([...line]);
      return true;
    }
    const left = length - line.length;
    const least = floorLeft[now[0]];
    if (least < 0 || least > left || left === 0 || lines.length >= most) return false;
    const key = of([...now]);
    if ((dead.get(key) ?? -1) >= left) return false;
    let any = false;
    for (const s of slidesFrom(floor, now)) {
      line.push(s);
      if (from(now.with(s.mover, s.to))) any = true;
      line.pop();
    }
    if (!any && lines.length < most) dead.set(key, left);
    return any;
  };
  from(at);
  return lines;
}
