/**
 * The planner `merges`: the next merge of a game that drops a number on an
 * equal one beside it, the two becoming their sum where it lands and leaving
 * the other square empty for good, until one number is left.
 *
 * Nothing grows into one of the smallest numbers, so each of them can only ever
 * merge with another as small. Whatever else is done first, that merge is still
 * to come, and no merge elsewhere makes it easier. So trying the merges of one
 * of the smallest numbers alone, at every position, misses no finish: the
 * search is small, and it proves a loss. The one tried is the one with the
 * fewest equals beside it.
 *
 * It plays the compiled move, and throws on one that does anything else to the
 * two numbers. What shows at sight that a position is lost is the
 * description's dead-end claims.
 */

import type { Relation } from "../../contract/hint-words.ts";
import {
  exhaustive,
  type FinishSearch,
  searchFinish,
} from "../../hint/finish-search.ts";
import {
  type Allowance,
  claimRelation,
  judgeRivals,
  type Verdict,
} from "../../hint/rival-judging.ts";
import {
  type SearchOutcome,
  searchRefusal,
  searchVerdict,
  solveBySearch,
} from "../../hint/search-outcome.ts";
import type { Layers, PositionRules } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import type { LookedAhead } from "../split-deal.ts";
import { type Builder, cellOf, type Planner, type PlannerContext } from "./planner.ts";

/** The move `merges` plans, the game's one; the binders that are the square a
 * number leaves and the one it lands on; the layer that holds the numbers, 0
 * where a square is empty; and how many positions a request may visit. */
export interface MergesMove {
  readonly merges: string;
  readonly from: string;
  readonly to: string;
  readonly layer: string;
  readonly budget: number;
}

/** What the planner says of a merge, as the facts of the `merges` planner
 * (`planners.ts`) hold them. */
interface MergesFacts {
  readonly left: number;
  readonly forced: boolean;
  readonly single: number;
  readonly why: "either" | "sight" | "ahead" | "unsettled";
  readonly springs: string;
  readonly victims: readonly number[];
  readonly after: readonly number[];
  readonly chain: number;
  readonly relation: Relation | null;
}

/** How a lost position is seen to be lost, by the merges of one of its
 * smallest numbers at a time. */
interface Refutation<M> {
  /** How many merges are tried before every one is seen to fail. */
  readonly tried: number;
  /** Of those, the ones that take the longest to fail. */
  readonly line: readonly M[];
}

/** What the planner works from: the move it plans, the board's compiled rules
 * and what the request may still visit. */
interface Merging<M extends { readonly move: string }, D extends string> {
  readonly how: MergesMove;
  readonly rules: PositionRules<Layers, M, D>;
  readonly allowance: Allowance;
}

const numbersLeft = (values: ArrayLike<number>): number => {
  let n = 0;
  for (let c = 0; c < values.length; c++) if (values[c] > 0) n++;
  return n;
};

const smallest = (values: ArrayLike<number>): number => {
  let least = Number.POSITIVE_INFINITY;
  for (let c = 0; c < values.length; c++)
    if (values[c] > 0 && values[c] < least) least = values[c];
  return least;
};

/** The position after `m`, which must do to its two squares what this planner
 * takes a merge to do, and nothing to another. */
function merged<M extends { readonly move: string }, D extends string>(
  { how, rules }: Merging<M, D>,
  p: Layers,
  m: M,
): Layers {
  const [from, to] = [cellOf(m, how.from), cellOf(m, how.to)];
  const was = p[how.layer];
  const after = rules.play(p, m);
  const now = after[how.layer];
  if (was[from] !== was[to] || now[from] !== 0 || now[to] !== 2 * was[to])
    throw new Error(`position: ${how.merges} is no merge of two equal numbers`);
  return after;
}

/** The merges of the smallest numbers, in the order the rules list them. */
const smallestMerges = <M extends { readonly move: string }, D extends string>(
  { how, rules }: Merging<M, D>,
  p: Layers,
): M[] => {
  const values = p[how.layer];
  const least = smallest(values);
  return rules.moves(p, how.merges, (m) => values[cellOf(m, how.from)] === least);
};

/** Of `merges`, those of the number `c`, either way. */
const mergesOf = <M extends { readonly move: string }>(
  how: MergesMove,
  merges: readonly M[],
  c: number,
): M[] => merges.filter((m) => cellOf(m, how.from) === c || cellOf(m, how.to) === c);

/** The merges the search tries from `p`: those of the smallest number with the
 * fewest equals beside it, the first of them in reading order. None where a
 * smallest number has no equal beside it, which nothing finishes from. */
function choices<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
): M[] {
  const values = p[t.how.layer];
  const least = smallest(values);
  const all = smallestMerges(t, p);
  let best: M[] | null = null;
  for (let c = 0; c < values.length; c++) {
    if (values[c] !== least) continue;
    const own = mergesOf(t.how, all, c);
    if (best === null || own.length < best.length) best = own;
  }
  return best ?? [];
}

const keyOf = (p: Layers, layer: string): string => p[layer].join();

function searchOf<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
): FinishSearch<Layers, M> {
  return {
    key: (p) => keyOf(p, t.how.layer),
    finished: (p) => t.rules.finished(p),
    lostAtAGlance: (p) => t.rules.deadEnd(p) !== null,
    *children(p) {
      for (const m of choices(t, p)) yield [m, merged(t, p, m)] as const;
    },
  };
}

const find = <M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
): SearchOutcome<M> =>
  searchFinish(p, searchOf(t), exhaustive(t.how.budget), t.allowance);

/** How the lost position `p` is seen to be lost, or null past the allowance. */
function refute<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  known: Map<string, Refutation<M> | null> = new Map(),
): Refutation<M> | null {
  if (t.rules.deadEnd(p) !== null) return { tried: 0, line: [] };
  const key = keyOf(p, t.how.layer);
  const had = known.get(key);
  if (had !== undefined) return had;
  const settle = (): Refutation<M> | null => {
    let tried = 0;
    let longest: { readonly m: M; readonly r: Refutation<M> } | null = null;
    for (const m of choices(t, p)) {
      if (--t.allowance.left < 0) return null;
      const r = refute(t, merged(t, p, m), known);
      if (r === null) return null;
      tried += 1 + r.tried;
      if (longest === null || r.tried > longest.r.tried) longest = { m, r };
    }
    return longest === null
      ? { tried, line: [] }
      : {
          tried,
          line: [longest.m, ...longest.r.line],
        };
  };
  const found = settle();
  known.set(key, found);
  return found;
}

/** A merge that can still finish, with what is said of it and how many merges
 * must be looked ahead at to see that no other of its number can. */
interface Reasoned<M> {
  readonly move: M;
  readonly facts: MergesFacts;
  readonly tried: number;
}

/** What is said of `m`, one of `all` the merges of the smallest numbers, from
 * which `p` can still finish, set against the others of its number: of the one
 * with no other equal beside it, where there is one. */
function reasoned<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  all: readonly M[],
  m: M,
): Reasoned<M> {
  const { how } = t;
  const [from, to] = [cellOf(m, how.from), cellOf(m, how.to)];
  // One equal beside a number is two merges, one each way.
  const single = [from, to].find((c) => mergesOf(how, all, c).length === 2);
  const rivals = mergesOf(how, all, single ?? from).filter((r) => r !== m);
  const { claim } = judgeRivals(rivals, how.budget, (r, allowance) =>
    settled({ ...t, allowance }, merged(t, p, r)),
  );
  const plain: MergesFacts = {
    left: numbersLeft(p[how.layer]) - 2,
    forced: single !== undefined,
    single: single ?? from,
    why: claim.kind === "unsettled" ? "unsettled" : "either",
    springs: "none",
    victims: [],
    after: [],
    chain: 0,
    relation: claimRelation(claim),
  };
  if (claim.kind !== "only")
    return {
      move: m,
      facts: plain,
      tried: claim.kind === "unsettled" ? Number.POSITIVE_INFINITY : 0,
    };

  const back = rivals.find((r) => cellOf(r, how.from) === to);
  if (back === undefined)
    throw new Error(`position: ${how.merges} goes one way between ${from} and ${to}`);
  const { tried, ...why } = failing(t, merged(t, p, back), merged(t, p, m));
  let others = 0;
  for (const r of rivals)
    if (r !== back)
      others += 1 + (refute(t, merged(t, p, r))?.tried ?? Number.POSITIVE_INFINITY);
  return { move: m, facts: { ...plain, ...why }, tried: tried + others };
}

/** Where `line` leads from `p`, or null where a merge of it is not of two equal
 * numbers. */
function played<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  line: readonly M[],
): Layers | null {
  let end = p;
  for (const m of line) {
    const values = end[t.how.layer];
    const [from, to] = [cellOf(m, t.how.from), cellOf(m, t.how.to)];
    if (values[from] === 0 || values[from] !== values[to]) return null;
    end = merged(t, end, m);
  }
  return end;
}

/** How long `line` is without the merges its dead end comes without. The
 * search takes the smallest numbers first wherever they are, and one far from
 * where the board is lost has no part in why. */
function needed<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  line: readonly M[],
): number {
  for (const m of line) {
    const less = line.filter((o) => o !== m);
    const end = played(t, p, less);
    if (end !== null && t.rules.deadEnd(end) !== null) return needed(t, p, less);
  }
  return line.length;
}

/** A merge from `p` that cannot be avoided and loses the board either way
 * round: of a smallest number with one equal beside it, which has to merge with
 * that one whatever else is done first. Null where there is none. The way round
 * given is one that would not lose after the right merge, `right`, so that what it
 * strands is the wrong one's doing. */
function cornered<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  right: Layers,
): M | null {
  const loses = (at: Layers, o: M) => {
    const end = played(t, at, [o]);
    return end !== null && t.rules.deadEnd(end) !== null;
  };
  const all = smallestMerges(t, p);
  for (const m of all) {
    const both = mergesOf(t.how, all, cellOf(m, t.how.from));
    if (both.length !== 2) continue;
    if (both.every((o) => loses(p, o)) && !loses(right, m)) return m;
  }
  return null;
}

/** How the lost position `p`, which the other square leaves in place of
 * `right`, is seen to fail, and how many merges are tried to see it. */
function failing<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  right: Layers,
): Pick<MergesFacts, "why" | "springs" | "victims" | "after" | "chain"> & {
  readonly tried: number;
} {
  const { how, rules } = t;
  const r = refute(t, p);
  if (r === null)
    return {
      why: "unsettled",
      springs: "none",
      victims: [],
      after: [],
      chain: 0,
      tried: Number.POSITIVE_INFINITY,
    };
  const ahead = r.tried > 0;
  const next = ahead ? cornered(t, p, right) : null;
  const end = next === null ? p : merged(t, p, next);
  const sprung = rules.deadEnd(end);
  return {
    why: ahead ? "ahead" : "sight",
    springs: sprung ?? "none",
    victims: sprung === null ? [] : rules.witnesses(sprung, end),
    after: next === null ? [] : [cellOf(next, how.from), cellOf(next, how.to)],
    // One merge on is enough only where it cannot be avoided.
    chain: !ahead ? 0 : next !== null ? 1 : Math.max(2, needed(t, p, r.line)),
    tried: r.tried,
  };
}

const settled = <M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
): Verdict => searchVerdict(find(t, p));

/** The merge of the smallest numbers whose reason is the shortest to see, of
 * those `p` can still finish from: the fewest merges to try, then a number
 * with one equal beside it, then the first the rules list. */
function easiest<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
): Reasoned<M> | null {
  const all = smallestMerges(t, p);
  let best: Reasoned<M> | null = null;
  for (const m of all) {
    if (settled(t, merged(t, p, m)) !== "finishes") continue;
    const own = reasoned(t, p, all, m);
    if (
      best === null ||
      own.tried < best.tried ||
      (own.tried === best.tried && own.facts.forced && !best.facts.forced)
    )
      best = own;
  }
  return best;
}

/** How many ways finish `p`, counted no further than `most`, or null past the
 * budget. The order of the merges makes no other way, nor does which of the
 * last two numbers is dropped on the other. */
function waysOf<M extends { readonly move: string }, D extends string>(
  t: Merging<M, D>,
  p: Layers,
  most: number,
  known: Map<string, number> = new Map(),
): number | null {
  if (t.rules.finished(p)) return 1;
  if (t.rules.deadEnd(p) !== null) return 0;
  const key = keyOf(p, t.how.layer);
  const had = known.get(key);
  if (had !== undefined) return had;
  if (--t.allowance.left < 0) return null;
  const tries = choices(t, p);
  const last = numbersLeft(p[t.how.layer]) === 2;
  let sum = 0;
  for (const m of last ? tries.slice(0, 1) : tries) {
    const n = waysOf(t, merged(t, p, m), most, known);
    if (n === null) return null;
    sum = Math.min(sum + n, most);
    if (sum === most) break;
  }
  known.set(key, sum);
  return sum;
}

/** The planner of the merge `how` names, under the compiled `rules`. */
export function merger<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: MergesMove, rules: PositionRules<P, M, D>) {
  // The planner reads `how.layer` alone, which the compiler holds `P` to have.
  const own = rules as unknown as PositionRules<Layers, M, D>;
  const asked = (): Merging<M, D> => ({
    how,
    rules: own,
    allowance: { left: how.budget },
  });
  return {
    find: (p: P): SearchOutcome<M> => find(asked(), p),
    easiest: (p: P): Reasoned<M> | null => easiest(asked(), p),
    ways: (p: P, most: number): number | null => waysOf(asked(), p, most),
    /** How many merges of the hint's own line to a finish have to be looked
     * ahead for, and the longest way on to a dead end it shows for one, or null
     * where it has no line or leaves a merge unsettled. */
    lookedAhead(p: P): LookedAhead | null {
      let at: Layers = p;
      let n = 0;
      let deep = 0;
      while (!own.finished(at)) {
        const t = asked();
        const step = easiest(t, at);
        if (step === null || step.facts.why === "unsettled") return null;
        if (step.tried > 0) n++;
        deep = Math.max(deep, step.facts.chain);
        at = merged(t, at, step.move);
      }
      return { ahead: n, deep };
    },
  };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: MergesMove): Planner<PositionState<P, B>, M> {
  const on = (s: PositionState<P, B>) => merger<P, M, D>(how, cx.rulesOf(s));
  return {
    finds: true,
    plan(s) {
      const planner = on(s);
      const found = planner.find(s.position);
      if (found.kind !== "found") return searchRefusal(found);
      const [first] = found.line;
      // A finished board, which the midend answers before asking.
      if (first === undefined) return [];
      const step = planner.easiest(s.position);
      if (step === null) return searchRefusal({ kind: "out-of-reach" });
      return [{ move: step.move, facts: step.facts }];
    },
    // A board past the budget is not said to be lost.
    canFinish: (s) => on(s).find(s.position).kind !== "lost",
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(from.position),
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
  };
}

export const mergesPlanner: Builder<MergesMove> = build;
