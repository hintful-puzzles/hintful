/**
 * The planner `mends`: a shortest line of a game's one move, on columns, by
 * a count of what is astray that no move lowers by more than one.
 *
 * That count is a bound on the moves left, and nearly exact where each move
 * can put one place right: a search by it (A*) goes almost straight to the
 * finish. Where no move from a position lowers it, one more is needed, which
 * settles a board whose first move must set something aside without listing
 * all it could reach. The search ends where nothing more can be reached, so it
 * proves a loss as well.
 *
 * It plays the compiled move, so the description's move and its `astray` are
 * the only copies, and a move that lowered the count by more would make the
 * line no shortest one: it throws there.
 */

import { BucketQueue } from "../../board/bucket-queue.ts";
import { judgeRivals, saidOf } from "../../hint/rival-judging.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { PositionState } from "../board.ts";
import { binderOf } from "../named-move.ts";
import type { PlannerFacts } from "../planners.ts";
import type { Layers, PositionRules } from "../position-runtime.ts";
import {
  type SearchOutcome,
  searchRefusal,
  searchVerdict,
  solveBySearch,
} from "../search/search-outcome.ts";
import type { Builder, Planner, PlannerContext, Sorter } from "./planner.ts";

/** The move `mends` plans, the game's one; the binders that are the cell it
 * takes from and the cell it lands on; the layer, a value a slot of each
 * column; the views that hold of a cell astray and, by color, of the cells of
 * the string of that color, where the columns are strings; and the positions
 * a search may list, for the line and for all of its first move's rivals. */
export interface MendsMove {
  readonly mends: string;
  readonly from: string;
  readonly to: string;
  readonly layer: string;
  readonly astray: string;
  readonly own?: string;
  readonly budget: number;
  readonly rivals: number;
}

type Views<P> = Readonly<Record<string, (p: P, ...a: number[]) => readonly number[]>>;

/** Which of the colors on `p` each column is tied to, 0 where to none: `own`
 * holds of a color's cells. */
function tiedTo<P extends Layers>(
  views: Views<P>,
  own: string,
  p: P,
  layer: string,
  w: number,
): number[] {
  const colors = new Array<number>(w).fill(0);
  for (const v of new Set(p[layer]))
    if (v !== 0) for (const c of views[own](p, v)) colors[c % w] = v;
  return colors;
}

/** A position the search listed: how it was come to, and by how many moves. */
interface Node<P, M> {
  readonly p: P;
  readonly made: number;
  readonly astray: number;
  readonly from: Node<P, M> | null;
  readonly move: M | null;
  /** The positions a move on, once they were made: a node is taken up twice
   * where no move from it lowers the count. */
  next: readonly Node<P, M>[] | null;
}

/** `p`'s key: its columns, those tied to none of the `colors` still on it in any
 * order. */
function keyOf(
  values: Layers[string],
  { w, h }: GridSpace,
  colors: readonly number[] | null,
): string {
  const tied: string[] = [];
  const loose: string[] = [];
  for (let x = 0; x < w; x++) {
    let column = "";
    for (let y = 0; y < h; y++) column += String.fromCharCode(values[y * w + x]);
    if (colors === null || colors[x] === 0 || !values.includes(colors[x]))
      loose.push(column);
    else tied.push(column);
  }
  return tied.concat(loose.sort()).join("");
}

/** The moves that led to `n`. */
function lineTo<P, M>(n: Node<P, M>): M[] {
  const line: M[] = [];
  for (let at = n; at.from !== null && at.move !== null; at = at.from)
    line.unshift(at.move);
  return line;
}

/** What the search reads of one board. */
interface Mending<P extends Layers, M, D extends string> {
  readonly how: MendsMove;
  readonly sp: GridSpace;
  readonly views: Views<P>;
  readonly rules: PositionRules<P, M, D>;
}

/** The positions a move on from `n`. */
function nextOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>({ how, views, rules }: Mending<P, M, D>, n: Node<P, M>): Node<P, M>[] {
  return rules.moves(n.p).map((move) => {
    const p = rules.play(n.p, move);
    const astray = views[how.astray](p).length;
    if (astray < n.astray - 1)
      throw new Error(
        `mends: a ${move.move} lowers ${how.astray} from ${n.astray} to ${astray}`,
      );
    return { p, made: n.made + 1, astray, from: n, move, next: null };
  });
}

/** The positions listed and those still to take up, the fewest moves in all
 * first. */
class Listed<P extends Layers, M> {
  private readonly fewest = new Map<string, number>();
  private readonly queue = new BucketQueue<Node<P, M>>();
  constructor(private readonly key: (p: P) => string) {}

  get size(): number {
    return this.fewest.size;
  }

  /** Lists `n`, unless it was come to by as few moves before. */
  add(n: Node<P, M>): void {
    const at = this.key(n.p);
    if ((this.fewest.get(at) ?? Number.POSITIVE_INFINITY) <= n.made) return;
    this.fewest.set(at, n.made);
    this.queue.push(n.made + n.astray, n);
  }

  /** Puts `n` back, as one that needs a move more than is astray. */
  putBack(n: Node<P, M>): void {
    this.queue.push(n.made + n.astray + 1, n);
  }

  /** The next to take up, passing by any since come to by fewer moves. */
  take(): Node<P, M> | null {
    for (;;) {
      const n = this.queue.pop();
      if (n === null || (this.fewest.get(this.key(n.p)) ?? 0) >= n.made) return n;
    }
  }
}

/** The fewest moves that finish `start`, a proof that none do, or neither once
 * `budget` positions are listed; and how many were. */
function searched<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  cx: Mending<P, M, D>,
  start: P,
  budget: number,
): { readonly outcome: SearchOutcome<M>; readonly listed: number } {
  const { how, sp, views, rules } = cx;
  const { layer, own } = how;
  // No move brings a color to the board, so the start's serve every position.
  const colors = own === undefined ? null : tiedTo(views, own, start, layer, sp.w);
  const list = new Listed<P, M>((p) => keyOf(p[layer], sp, colors));
  const astray = views[how.astray](start).length;
  list.add({ p: start, made: 0, astray, from: null, move: null, next: null });
  const said = (outcome: SearchOutcome<M>) => ({ outcome, listed: list.size });
  for (let n = list.take(); n !== null; n = list.take()) {
    const { p, next } = n;
    if (rules.finished(p)) return said({ kind: "found", line: lineTo(n) });
    if (list.size > budget) return said({ kind: "out-of-reach" });
    const after = next ?? nextOf(cx, n);
    const mended = n.astray;
    if (next === null && !after.some((m) => m.astray < mended)) {
      n.next = after;
      list.putBack(n);
      continue;
    }
    n.next = null;
    // The last put in is the first taken up: what mends goes in last.
    for (const m of [...after].sort((a, b) => b.astray - a.astray)) list.add(m);
  }
  return said({ kind: "lost" });
}

/** What is said of the first move of `line` from `p`. */
function factsOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(cx: Mending<P, M, D>, p: P, line: readonly M[]): PlannerFacts<"mends"> {
  const { how, sp, rules } = cx;
  const [first, second] = line;
  const column = (m: M, binder: string) => binderOf(m, binder) % sp.w;
  const source = column(first, how.from);
  const same = (m: M) =>
    binderOf(m, how.from) === binderOf(first, how.from) &&
    binderOf(m, how.to) === binderOf(first, how.to);
  const rivals = rules.moves(p).filter((m) => !same(m));
  const { claim } = judgeRivals(rivals, how.rivals, (m, allowance) => {
    if (allowance.left <= 0) return "unknown";
    const { outcome, listed } = searched(cx, rules.play(p, m), allowance.left);
    allowance.left -= listed;
    return searchVerdict(outcome);
  });
  const { verdict, relation } = saidOf(claim);
  return {
    left: line.length,
    next: binderOf(second ?? first, how.from),
    frees: second !== undefined && column(second, how.from) === source,
    opens: second !== undefined && column(second, how.to) === source,
    verdict,
    relation,
  };
}

/** The search on one board, and what it says of a line's first move. */
export function mender<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: MendsMove, sp: GridSpace, views: Views<P>, rules: PositionRules<P, M, D>) {
  const cx: Mending<P, M, D> = { how, sp, views, rules };
  return {
    search: (p: P, budget = how.budget) => searched(cx, p, budget),
    factsOf: (p: P, line: readonly M[]) => factsOf(cx, p, line),
  };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: MendsMove): Planner<PositionState<P, B>, M> {
  const { views } = cx;
  if (views === undefined)
    throw new Error(`position: ${how.astray} counted, and no views`);
  const on = (s: PositionState<P, B>) => {
    const sp = cx.spaceOf(s);
    const seen = views(sp, s.board.dealt, s.board.variations);
    return mender<P, M, D>(how, sp, seen, cx.rulesOf(s));
  };
  return {
    finds: true,
    aims: "fewest",
    plan(s) {
      const planner = on(s);
      const { outcome } = planner.search(s.position);
      if (outcome.kind !== "found") return searchRefusal(outcome);
      const { line } = outcome;
      // A finished board, which the midend answers before asking.
      if (line.length === 0) return [];
      return [{ move: line[0], facts: planner.factsOf(s.position, line) }];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).search(from.position).outcome,
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
  };
}

export const mendsPlanner: Builder<MendsMove> = build;

export const mendsSorter: Sorter<MendsMove> = (how, { sp, rules, views }) => {
  if (views === null) throw new Error(`position: ${how.astray} counted, and no views`);
  const { search } = mender(how, sp, views, rules);
  return (position) => search(position).outcome.kind === "found";
};
