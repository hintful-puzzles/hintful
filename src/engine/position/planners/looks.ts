/**
 * The planner `looks`: it tries each move and the moves after it to a fixed
 * depth, and makes the one whose position is best by one measure, of a
 * region grown from a cell. Upstream's `flood.c` plans its fills so
 * (`choosemove_recurse` and `search`), and this makes its choices in its
 * order, so a deal finds the limit upstream's would.
 */

import { GAME_OVER } from "../../contract/hint-refusal.ts";
import { NO_SOLUTION_FROM_HERE } from "../../contract/solve-failure.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import { stepBudget } from "../../solve/step-budget.ts";
import type { Builder } from "./planner.ts";

/** The move `looks` plans, the game's one; the layer its measure reads, from
 * the cell `from` gives on a grid; and how many moves it tries ahead. */
export interface LooksMove {
  readonly looks: string;
  readonly layer: string;
  readonly depth: number;
  from(sp: GridSpace): number;
}

/** A position's score, the lesser better, compared place by place. */
type Score = readonly [number, number, number];

/** A position with no move that is not finished: worse than any other. */
const WORST: Score = [Number.POSITIVE_INFINITY, 0, 0];

const less = (a: Score, b: Score): boolean =>
  a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];

/**
 * The measure of `values` from cell `from`: how many changes of value a walk
 * to the furthest cell crosses, a step to a neighbor of another value costing
 * one; how many cells are that far; and how many cost none, negated so that
 * more is better.
 */
export function regionScore(
  values: ArrayLike<number>,
  adj: readonly (readonly number[])[],
  from: number,
): Score {
  const cost = new Int32Array(values.length).fill(-1);
  cost[from] = 0;
  let layer = [from];
  let none = 0;
  for (let d = 0; ; d++) {
    // The cells of this cost: those a step of no cost reaches from it.
    for (let i = 0; i < layer.length; i++) {
      const c = layer[i];
      for (const e of adj[c])
        if (cost[e] < 0 && values[e] === values[c]) {
          cost[e] = d;
          layer.push(e);
        }
    }
    if (d === 0) none = layer.length;
    const next: number[] = [];
    for (const c of layer)
      for (const e of adj[c])
        if (cost[e] < 0) {
          cost[e] = d + 1;
          next.push(e);
        }
    if (next.length === 0) return [d, layer.length, -none];
    layer = next;
  }
}

/** The moves `how` makes from `start` while the board is not finished, and
 * whether they finish it: where a position has no move, they stop short. */
export function looksLine<P extends Layers, M extends { readonly move: string }>(
  how: LooksMove,
  rules: PositionRules<P, M>,
  sp: GridSpace,
  start: P,
): { readonly line: readonly M[]; readonly finished: boolean } {
  const from = how.from(sp);
  /** The best move from `p`, tried `level` moves ahead of the line, and the
   * score of the position it leads to. A finish ends the search at once,
   * the sooner the better. */
  const choose = (p: P, level: number): { move: M | null; score: Score } => {
    let best = { move: null as M | null, score: WORST };
    for (const m of rules.moves(p)) {
      const q = rules.play(p, m);
      if (rules.finished(q)) return { move: m, score: [-1, level, 0] };
      const score =
        level < how.depth - 1
          ? choose(q, level + 1).score
          : regionScore(q[how.layer], sp.adj4, from);
      if (less(score, best.score)) best = { move: m, score };
    }
    return best;
  };
  // A measure that a move can leave unchanged may make it again and again;
  // the budget turns a line that never finishes into an error.
  const budget = stepBudget("looks");
  const line: M[] = [];
  let p = start;
  while (!rules.finished(p)) {
    budget.tick();
    const { move } = choose(p, 0);
    if (move === null) return { line, finished: false };
    line.push(move);
    p = rules.play(p, move);
  }
  return { line, finished: true };
}

export const looksPlanner: Builder<LooksMove> = (cx, how) => {
  /** The line from `s`, or `null` where it stops short: the board is then
   * lost before it is finished. */
  const lineOf = (s: Parameters<typeof cx.rulesOf>[0]) => {
    const { line, finished } = looksLine(how, cx.rulesOf(s), cx.spaceOf(s), s.position);
    return finished ? line : null;
  };
  const fallsShort = { ok: false, error: NO_SOLUTION_FROM_HERE } as const;
  return {
    aims: "few",
    plan(s) {
      if (cx.rulesOf(s).lost(s.position)) return { ok: false, error: GAME_OVER };
      return lineOf(s)?.map((move) => ({ move, facts: {} })) ?? fallsShort;
    },
    solve(_start, s) {
      const line = lineOf(s);
      return line === null ? fallsShort : { ok: true, move: { line } };
    },
  };
};
