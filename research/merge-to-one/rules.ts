/**
 * The rules, the solver and the reasons of the merge-to-one prototype
 * (`openspec/changes/add-merge-to-one`).
 *
 * A number moves only by merging, and an empty square never blocks a merge. So
 * which merges are made is all that matters, never their order beyond what each
 * needs. The smallest numbers can only ever merge with each other, since nothing
 * is left to grow into one of them: taking them first loses no way out.
 */
import { type RandomState, randomUpto } from "../../src/engine/random/index.ts";

/** A square board; 0 is an empty square. */
export interface Board {
  readonly n: number;
  readonly cells: readonly number[];
}

/** The number in `from` dropped on the equal number in `to`. */
export interface Merge {
  readonly from: number;
  readonly to: number;
}

export const beside = (n: number, i: number): number[] => {
  const x = i % n;
  const out: number[] = [];
  if (i >= n) out.push(i - n);
  if (x > 0) out.push(i - 1);
  if (x < n - 1) out.push(i + 1);
  if (i < n * (n - 1)) out.push(i + n);
  return out;
};

export const equalsBeside = ({ n, cells }: Board, i: number): number[] =>
  beside(n, i).filter((j) => cells[j] === cells[i]);

export function merge({ n, cells }: Board, { from, to }: Merge): Board {
  const next = [...cells];
  next[to] += next[from];
  next[from] = 0;
  return { n, cells: next };
}

export const left = ({ cells }: Board): number => cells.filter((v) => v > 0).length;

export const anyMerge = (b: Board): boolean =>
  b.cells.some((v, i) => v > 0 && equalsBeside(b, i).length > 0);

const smallest = ({ cells }: Board): number => Math.min(...cells.filter((v) => v > 0));

/** What shows at sight that a board cannot be finished, and where. */
export type Fault =
  | { readonly kind: "cut"; readonly at: readonly number[] }
  | { readonly kind: "alone"; readonly at: readonly number[] };

export function faultOf(b: Board): Fault | null {
  const { n, cells } = b;
  const low = smallest(b);
  if (left(b) === 1) return null;
  const alone = cells.flatMap((v, i) =>
    v === low && equalsBeside(b, i).length === 0 ? [i] : [],
  );
  if (alone.length > 0) return { kind: "alone", at: alone };
  const start = cells.findIndex((v) => v > 0);
  const seen = new Set([start]);
  for (const i of seen) for (const j of beside(n, i)) if (cells[j] > 0) seen.add(j);
  if (seen.size === left(b)) return null;
  const rest = cells.flatMap((v, i) => (v > 0 && !seen.has(i) ? [i] : []));
  return { kind: "cut", at: rest.length < seen.size ? rest : [...seen] };
}

/** The merges the first of the smallest numbers can make: it must make one. */
function choices(b: Board): Merge[] {
  const i = b.cells.indexOf(smallest(b));
  return equalsBeside(b, i).flatMap((j) => [
    { from: i, to: j },
    { from: j, to: i },
  ]);
}

/** How many ways finish `b`, counted no further than `most`. The two directions
 * of the last merge are one way. */
export function ways(b: Board, most: number): number {
  const known = new Map<string, number>();
  const count = (at: Board): number => {
    if (left(at) <= 2) return left(at) === 1 || anyMerge(at) ? 1 : 0;
    if (faultOf(at) !== null) return 0;
    const key = at.cells.join();
    const had = known.get(key);
    if (had !== undefined) return had;
    let sum = 0;
    for (const m of choices(at)) {
      sum += count(merge(at, m));
      if (sum >= most) break;
    }
    known.set(key, sum);
    return sum;
  };
  return count(b);
}

export const canFinish = (b: Board): boolean => ways(b, 1) > 0;

/** How many merges must be tried to see that `b` cannot be finished. */
function trouble(b: Board): number {
  const seen = new Set<string>();
  const walk = (at: Board): void => {
    if (faultOf(at) !== null) return;
    for (const m of choices(at)) {
      const next = merge(at, m);
      const key = next.cells.join();
      if (seen.has(key)) continue;
      seen.add(key);
      walk(next);
    }
  };
  walk(b);
  return seen.size;
}

/** Why a merge of two of the smallest numbers is the one to make. */
export interface Reason {
  readonly move: Merge;
  /** The number with one equal neighbor, or null where the pair itself is found
   * by trying the others. */
  readonly single: number | null;
  /** What is wrong at sight with ending on the other square; null where that
   * shows only later, or where either square will do. */
  readonly fault: Fault | null;
  /** Merges to try before the wrong choices are all seen to fail. */
  readonly ahead: number;
  readonly eitherSquare: boolean;
}

/** The reason to merge `from` into `to`, two of the smallest numbers. */
function reasonFor(b: Board, move: Merge): Reason {
  const { from, to } = move;
  const back = merge(b, { from: to, to: from });
  const eitherSquare = left(b) === 2 || canFinish(back);
  const single = [from, to].find((k) => equalsBeside(b, k).length === 1) ?? null;
  const fault = eitherSquare ? null : faultOf(back);
  let ahead = eitherSquare || fault !== null ? 0 : 1 + trouble(back);
  if (single === null)
    for (const k of equalsBeside(b, from))
      if (k !== to)
        for (const m of [
          { from, to: k },
          { from: k, to: from },
        ])
          ahead += 1 + trouble(merge(b, m));
  return { move, single, fault, ahead, eitherSquare };
}

/** The easiest step to give a reason for, or null where `b` cannot be finished. */
export function nextStep(b: Board): Reason | null {
  if (left(b) < 2 || !canFinish(b)) return null;
  const low = smallest(b);
  const cost = (r: Reason) => r.ahead * 2 + (r.single === null ? 1 : 0);
  let best: Reason | null = null;
  for (const [from, v] of b.cells.entries()) {
    if (v !== low) continue;
    for (const to of equalsBeside(b, from)) {
      if (!canFinish(merge(b, { from, to }))) continue;
      const step = reasonFor(b, { from, to });
      if (best === null || cost(step) < cost(best)) best = step;
    }
  }
  return best;
}

/** The steps to the end, each the easiest to give a reason for. */
export function solution(b: Board): Reason[] {
  const out: Reason[] = [];
  for (let at = b; left(at) > 1; ) {
    const step = nextStep(at);
    if (step === null) throw new Error("no way to finish");
    out.push(step);
    at = merge(at, step.move);
  }
  return out;
}

/** A full board, by splitting one number in two again and again. */
export function deal(n: number, random: RandomState): Board {
  let cells: number[] = Array.from({ length: n * n }, () => 0);
  cells[randomUpto(random, n * n)] = 1;
  while (cells.includes(0)) {
    const splits = cells.flatMap((v, i) =>
      v > 0
        ? beside(n, i)
            .filter((j) => cells[j] === 0)
            .map((j) => [i, j])
        : [],
    );
    const [i, j] = splits[randomUpto(random, splits.length)];
    if (cells[i] === 1) cells = cells.map((v) => v * 2);
    cells[i] /= 2;
    cells[j] = cells[i];
  }
  return { n, cells };
}
