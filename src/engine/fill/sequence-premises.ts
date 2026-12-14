/**
 * What a hint of a board numbered along one path reads of it
 * (`play.sequence`): where each number stands, which squares are empty, how
 * far apart two squares are, and what a missing number's square must be near.
 *
 * A missing number `n` must be within `d` steps of number `m` when they are `d`
 * apart on the path. Where `m` stands is either a square on the board (it is
 * placed) or, where the board has arrows, somewhere on its arrow's line. A
 * placed-only premise list over a board without arrows is straight reach.
 */

import { NOWHERE, numberAt, type SequenceFacts } from "./sequence.ts";
import { onArrowLine } from "./sequence-selection.ts";

/** A board as the hint reads it, its numbers counted from 1. */
export interface PathRead {
  readonly f: SequenceFacts;
  readonly values: ArrayLike<number>;
  /** Where each number stands, by number (`sequence.ts`'s `positionsOf`). */
  readonly positions: Int32Array;
  /** The square holding each number's arrow, {@link NOWHERE} where it has
   * none. */
  readonly arrows: Int32Array;
  /** The squares the path takes that hold no number. */
  readonly empty: readonly number[];
}

export function readPath(
  f: SequenceFacts,
  values: ArrayLike<number>,
  positions: Int32Array,
): PathRead {
  const arrows = new Int32Array(f.last + 1).fill(NOWHERE);
  for (const [c, { n }] of f.arrows) if (n <= f.last) arrows[n] = c;
  const empty: number[] = [];
  for (let c = 0; c < f.w * f.h; c++)
    if (f.open(c) && numberAt(values, f, c) === 0) empty.push(c);
  return { f, values, positions, arrows, empty };
}

/** The steps from each square to every other, walls and numbers not in the
 * way, kept by the board's facts and filled as asked. */
const distances = new WeakMap<SequenceFacts, Map<number, Int32Array>>();

function stepsFrom(f: SequenceFacts, a: number): Int32Array {
  const out = new Int32Array(f.w * f.h).fill(f.w * f.h);
  out[a] = 0;
  const queue = [a];
  for (let i = 0; i < queue.length; i++)
    for (const p of f.steps[queue[i]])
      if (out[p] > out[queue[i]] + 1) {
        out[p] = out[queue[i]] + 1;
        queue.push(p);
      }
  return out;
}

/** How few steps the path could take from square `a` to square `b`. */
export function stepDistance(f: SequenceFacts, a: number, b: number): number {
  let of = distances.get(f);
  if (of === undefined) {
    of = new Map();
    distances.set(f, of);
  }
  let from = of.get(a);
  if (from === undefined) {
    from = stepsFrom(f, a);
    of.set(a, from);
  }
  return from[b];
}

/** Whether rim arrow `a` points along a line through square `c`. */
export const onLine = (f: SequenceFacts, a: number, c: number): boolean =>
  onArrowLine(a, c, f.w, f.h);

/** The squares of the board along the line arrow `a` points. */
export function lineSquares(f: SequenceFacts, a: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < f.w * f.h; c++)
    if (!f.off.has(c) && !f.arrows.has(c) && onLine(f, a, c)) out.push(c);
  return out;
}

/** The shape of an arrow's line, as a sentence names it. */
export type LineKind = "row" | "column" | "diagonal";

export function lineKind(f: SequenceFacts, a: number): LineKind {
  const r = Math.floor(a / f.w);
  const c = a % f.w;
  if (r > 0 && r < f.h - 1) return "row";
  if (c > 0 && c < f.w - 1) return "column";
  return "diagonal";
}

/** Number `m`, `d` places from the number measured, placed at `cell`. */
export interface Placed {
  readonly m: number;
  readonly d: number;
  readonly cell: number;
  readonly arrow: null;
}

/** Number `m`, `d` places away and missing, somewhere on `arrow`'s line. */
export interface OnLine {
  readonly m: number;
  readonly d: number;
  readonly cell: null;
  readonly arrow: number;
}

/** What a number's square must be within `d` steps of. */
export type Premise = Placed | OnLine;

/**
 * Every premise on `n`, below it first: walking the path away from `n` on each
 * side, each missing number with an arrow, up to and including the first
 * placed number.
 */
export function premisesOf(b: PathRead, n: number): Premise[] {
  const out: Premise[] = [];
  for (const dir of [-1, 1]) {
    for (let m = n + dir, d = 1; m >= 1 && m <= b.f.last; m += dir, d++) {
      const cell = b.positions[m];
      if (cell !== NOWHERE) {
        out.push({ m, d, cell, arrow: null });
        break;
      }
      if (b.arrows[m] !== NOWHERE) out.push({ m, d, cell: null, arrow: b.arrows[m] });
    }
  }
  return out;
}

/** Whether `sq` satisfies `p`: within `p.d` steps of its square, or of an
 * empty square on its line. */
export function allows(b: PathRead, p: Premise, sq: number): boolean {
  if (p.cell !== null) return stepDistance(b.f, sq, p.cell) <= p.d;
  return b.empty.some(
    (e) => onLine(b.f, p.arrow, e) && stepDistance(b.f, sq, e) <= p.d,
  );
}

/** The empty squares on arrow `a`'s line, or all of them where it is
 * {@link NOWHERE}. */
export function squaresOnLine(b: PathRead, a: number): readonly number[] {
  return a === NOWHERE ? b.empty : b.empty.filter((e) => onLine(b.f, a, e));
}

/**
 * The empty squares on arrow `a`'s line (any, where it is {@link NOWHERE}) that
 * satisfy every premise: a step's reasons restated from the board alone, so a
 * test can check they single out the square it fills.
 */
export function squaresMeeting(
  b: PathRead,
  a: number,
  premises: readonly Premise[],
): number[] {
  return squaresOnLine(b, a).filter((sq) => premises.every((p) => allows(b, p, sq)));
}
