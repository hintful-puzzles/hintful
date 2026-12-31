/**
 * The planner `reaches`: every position a game's one move can reach from a
 * board, and how far each is from finished.
 *
 * It is for a board whose columns are tubes that hold pieces and whose
 * positions are few enough to list (Ball Sort: a few thousand at the default
 * size). A breadth-first sweep finds the positions, taking two that differ
 * only in the order of their columns as one, and a sweep back from the
 * finished ones measures each. That table answers everything the game asks:
 * the fewest moves that finish a board and the first of them (the hint, Solve),
 * whether a position is lost (the proof), and whether a rival move still leaves
 * a board that can finish. Being exhaustive, it proves a loss as surely as it
 * finds a finish; only its budget, in positions, leaves one unsettled.
 *
 * It plays the compiled move, so the description's pour is the only copy: a
 * packed copy of it ran about 3.5 times faster and agreed by test, measured
 * 2026-12-09 (`add-ball-sort`'s `solver.ts` against the compiled rules), and
 * the compiled one is within the bound a deal is held to. Two things keep it
 * there: a deal asks `sorts`, which stops at the first finished position, and a
 * walk keeps its sweep, since a position's distance does not depend on the
 * board the sweep began from.
 */

import type { Relation } from "../../contract/hint-words.ts";
import { need } from "../../contract/need.ts";
import { bestBy } from "../../hint/best-by.ts";
import {
  type Allowance,
  judgeRivals,
  saidOf,
  type Verdict,
} from "../../hint/rival-judging.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { PositionState } from "../board.ts";
import { binderOf } from "../named-move.ts";
import type { Layers, PositionRules } from "../position-runtime.ts";
import type { SearchOutcome } from "../search/search-outcome.ts";
import { searchRefusal, solveBySearch } from "../search/search-outcome.ts";
import type { Builder, Planner, PlannerContext, Sorter } from "./planner.ts";

/** The move `reaches` plans, the game's one; the binders that are the cell a
 * move takes from and the cell it lands on; the layer, whose columns are the
 * tubes; and how many positions the sweep may list. */
export interface ReachesMove {
  readonly reaches: string;
  readonly from: string;
  readonly to: string;
  readonly layer: string;
  readonly budget: number;
}

/** What the planner says of the first move of a line, as the facts of the
 * `reaches` planner (`planners.ts`) hold them. */
interface ReachesFacts {
  readonly left: number;
  /** The move leaves the column it lands in full of one value. */
  readonly fills: boolean;
  /** The move leaves its source column holding something, and the line takes
   * from that column again before it adds to it. */
  readonly frees: boolean;
  /** The move lands in an empty column that the line fills before it takes
   * from it. */
  readonly starts: boolean;
  /** No other move leaves as many moves to make. */
  readonly roomiest: boolean;
  /** `oneOther` where the one other move there is leads to a position that cannot
   * finish, else `unsettled`. */
  readonly verdict: "unsettled" | "oneOther";
  /** The cells that other move changes. */
  readonly rival: readonly number[];
  readonly relation: Relation | null;
}

/** What a move allowed from a position leaves, and the position it reaches. */
interface Step<P, M> {
  readonly move: M;
  readonly board: P;
}

/** What a sweep lists: the positions by key, and the distance of each (-1
 * where none finishes). Distances belong to the position, not to the board a
 * sweep began from, so one sweep serves every board reached from it. */
export interface Table {
  readonly ids: Map<string, number>;
  readonly dist: Int32Array;
}

/** What the planner works from: the move it plans, the board's size, the
 * board and its compiled rules, how a position's columns pack into its key,
 * and the sweep once made. */
interface Reaching<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
> {
  readonly how: ReachesMove;
  readonly w: number;
  readonly h: number;
  readonly base: P;
  readonly rules: PositionRules<P, M, D>;
  /** Where the last sweep of this deal was kept. */
  readonly kept: { table: Table | null } | null;
  /** One more than the largest value the layer holds, which no move
   * changes: a column of `h` values reads as one number in base `radix`,
   * while that fits (`packs`). */
  readonly radix: number;
  readonly packs: boolean;
  /** The packed columns of the position being keyed. */
  readonly codes: Float64Array;
  /** The sweep, once made: null past the budget. */
  swept: Table | null;
  made: boolean;
}

/** A position's key, its columns packed one number each: three 16-bit
 * characters of it, so the key is a short string that hashes quickly. */
function packedKey(
  r: Reaching<Layers, { readonly move: string }, string>,
  p: Layers,
): string {
  const { w, h, radix, codes } = r;
  const values = p[r.how.layer];
  for (let x = 0; x < w; x++) {
    let code = 0;
    for (let y = h - 1; y >= 0; y--) code = code * radix + values[y * w + x];
    codes[x] = code;
  }
  codes.sort();
  let out = "";
  for (let x = 0; x < w; x++) {
    const c = codes[x];
    out += String.fromCharCode(
      c % 65536,
      Math.floor(c / 65536) % 65536,
      Math.floor(c / 4294967296),
    );
  }
  return out;
}

/** A position's key: its columns, each read bottom up, in order. */
function keyOf<P extends Layers, M extends { readonly move: string }, D extends string>(
  r: Reaching<P, M, D>,
  p: P,
): string {
  if (r.packs)
    return packedKey(r as Reaching<Layers, { readonly move: string }, string>, p);
  const { w, h } = r;
  const values = p[r.how.layer];
  const cols: string[] = [];
  for (let x = 0; x < w; x++) {
    let col = "";
    for (let y = h - 1; y >= 0; y--) col += String.fromCharCode(values[y * w + x]);
    cols.push(col);
  }
  return cols.sort().join(",");
}

/** The moves a position allows, in order of the column they take from and
 * then the one they land in. */
function movesOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>, p: P): Step<P, M>[] {
  const { how, w } = r;
  return r.rules
    .moves(p)
    .sort(
      (a, b) =>
        (binderOf(a, how.from) % w) - (binderOf(b, how.from) % w) ||
        (binderOf(a, how.to) % w) - (binderOf(b, how.to) % w),
    )
    .map((move) => ({ move, board: r.rules.play(p, move) }));
}

/** The positions reached from the board by key, and the distance of each
 * that can finish (-1 where none does); null past the budget. */
function sweep<P extends Layers, M extends { readonly move: string }, D extends string>(
  r: Reaching<P, M, D>,
): Table | null {
  const { how, rules } = r;
  const ids = new Map<string, number>();
  const queue: P[] = [];
  const finished: number[] = [];
  // The moves between positions, as a child's parents in a list of heads and
  // links, so the sweep back from the finished ones allocates nothing.
  const head: number[] = [];
  const linkParent: number[] = [];
  const linkNext: number[] = [];
  const visit = (p: P): number => {
    const k = keyOf(r, p);
    const known = ids.get(k);
    if (known !== undefined) return known;
    const id = queue.length;
    ids.set(k, id);
    head.push(-1);
    queue.push(p);
    if (rules.finished(p)) finished.push(id);
    return id;
  };
  visit(r.base);
  for (let at = 0; at < queue.length; at++) {
    if (queue.length > how.budget) return null;
    const from = queue[at];
    for (const move of rules.moves(from)) {
      const child = visit(rules.play(from, move));
      if (child === at) continue;
      linkParent.push(at);
      linkNext.push(head[child]);
      head[child] = linkParent.length - 1;
    }
  }
  const dist = new Int32Array(queue.length).fill(-1);
  for (const id of finished) dist[id] = 0;
  const back = [...finished];
  for (let at = 0; at < back.length; at++) {
    const id = back[at];
    for (let l = head[id]; l >= 0; l = linkNext[l]) {
      const parent = linkParent[l];
      if (dist[parent] >= 0) continue;
      dist[parent] = dist[id] + 1;
      back.push(parent);
    }
  }
  return { ids, dist };
}

/** The sweep, made when first asked for: a deal asks `sorts` only. */
function tableOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>): Table | null {
  if (r.made) return r.swept;
  r.made = true;
  const { kept } = r;
  if (kept?.table?.ids.has(keyOf(r, r.base))) {
    r.swept = kept.table;
    return r.swept;
  }
  r.swept = sweep(r);
  if (kept !== null) kept.table = r.swept;
  return r.swept;
}

/** The fewest moves that finish `p`, or null where none does. `p` must be
 * reachable from the board this was built from. */
function distance<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>, p: P): number | null {
  const table = tableOf(r);
  const id = table?.ids.get(keyOf(r, p));
  if (id === undefined || table === null) return null;
  const d = table.dist[id];
  return d >= 0 ? d : null;
}

/**
 * The moves that finish `p` in the fewest. Of those that bring the board one
 * move nearer, each is the one that leaves the most moves that can still
 * finish, the first in order on a tie: the player's room is the secondary
 * objective, a tie-break among equal gains. Each is so chosen from where the
 * last left the board, so the line from any position on it is the rest of it.
 */
function lineOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>, p: P): Step<P, M>[] | null {
  const start = distance(r, p);
  if (start === null) return null;
  // How many moves from a position lead to one that can still finish.
  const liveRoom = (q: P): number =>
    movesOf(r, q).filter((s) => distance(r, s.board) !== null).length;
  let d: number = start;
  const out: Step<P, M>[] = [];
  let at = p;
  while (d > 0) {
    const nearer = movesOf(r, at).filter((s) => distance(r, s.board) === d - 1);
    const best = bestBy(nearer, (s) => liveRoom(s.board));
    if (best === null)
      throw new Error("reaches: a position the sweep measured has no move nearer");
    out.push(best.item);
    at = best.item.board;
    d--;
  }
  return out;
}

/** Whether column `x` of `values` is full of one value. */
function full(values: ArrayLike<number>, w: number, h: number, x: number): boolean {
  const v = values[(h - 1) * w + x];
  if (v === 0) return false;
  for (let y = 0; y < h; y++) if (values[y * w + x] !== v) return false;
  return true;
}

function empty(values: ArrayLike<number>, w: number, h: number, x: number): boolean {
  for (let y = 0; y < h; y++) if (values[y * w + x] !== 0) return false;
  return true;
}

/** The cells whose value differs between `p` and `after`. */
function changed(how: ReachesMove, p: Layers, after: Layers): number[] {
  const was = p[how.layer];
  const now = after[how.layer];
  return Array.from(was.keys()).filter((c) => was[c] !== now[c]);
}

/** Whether `line` takes from the column `source` again before it adds to
 * it: the next move that touches it decides what the line does with the
 * pieces the first move leaves there. */
function takesAgain(
  how: ReachesMove,
  w: number,
  rest: readonly object[],
  source: number,
) {
  for (const m of rest) {
    if (binderOf(m, how.from) % w === source) return true;
    if (binderOf(m, how.to) % w === source) return false;
  }
  return false;
}

/** Whether the line fills the column `target`, from `after`, before it
 * takes from it. */
function fillsBeforeTaking<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>, after: P, rest: readonly M[], target: number): boolean {
  const { how, w, h } = r;
  let at = after;
  for (const m of rest) {
    if (binderOf(m, how.from) % w === target) return false;
    at = r.rules.play(at, m);
    if (full(at[how.layer], w, h, target)) return true;
  }
  return false;
}

/** What is said of the first move of `line`, set against the other moves
 * from the board. `allowance` is what judging the rival may draw on. */
function factsOf<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(r: Reaching<P, M, D>, line: readonly M[], allowance: number): ReachesFacts {
  const { how, w, h, rules } = r;
  const [first, ...rest] = line;
  const p = r.base;
  const after = rules.play(p, first);
  const source = binderOf(first, how.from) % w;
  const target = binderOf(first, how.to) % w;
  const frees =
    !empty(after[how.layer], w, h, source) && takesAgain(how, w, rest, source);
  const starts =
    empty(p[how.layer], w, h, target) && fillsBeforeTaking(r, after, rest, target);

  const mine = movesOf(r, p);
  const room = bestBy(mine, (s) => rules.moves(s.board).length);
  const same = (m: M) =>
    binderOf(m, how.from) === binderOf(first, how.from) &&
    binderOf(m, how.to) === binderOf(first, how.to);
  const roomiest = room?.alone === true && same(room.item.move);

  const rivals = mine.filter((s) => !same(s.move));
  const judged =
    rivals.length === 1
      ? judgeRivals(rivals, allowance, (s, left: Allowance): Verdict => {
          left.left--;
          return distance(r, s.board) === null ? "lost" : "finishes";
        })
      : null;
  const said = judged === null ? null : saidOf(judged.claim);
  const either = said?.verdict === "oneOther";
  return {
    left: line.length,
    fills: full(after[how.layer], w, h, target),
    frees,
    starts,
    roomiest,
    verdict: either ? "oneOther" : "unsettled",
    rival: either ? changed(how, p, rivals[0].board) : [],
    relation: either ? said.relation : null,
  };
}

/** Whether some line of moves finishes the board, where that is all that is
 * asked: a depth-first search that stops at the first finished position, so
 * a board that sorts is settled without listing all its positions. False
 * where none does and past the budget alike. */
function sorts<P extends Layers, M extends { readonly move: string }, D extends string>(
  r: Reaching<P, M, D>,
): boolean {
  const { how, rules } = r;
  const seen = new Set<string>([keyOf(r, r.base)]);
  const stack: P[] = [r.base];
  while (stack.length > 0 && seen.size <= how.budget) {
    const at = need(stack.pop(), "a position to go on from");
    if (rules.finished(at)) return true;
    for (const move of rules.moves(at)) {
      const child = rules.play(at, move);
      const k = keyOf(r, child);
      if (seen.has(k)) continue;
      seen.add(k);
      stack.push(child);
    }
  }
  return false;
}

/** The planner of the moves `how` names, on the board `base`, whose
 * compiled rules are `rules`. */
export function reacher<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: ReachesMove,
  sp: GridSpace,
  base: P,
  rules: PositionRules<P, M, D>,
  /** Where the last sweep of this deal was kept: the hint of each step of a
   * walk asks from a position the one before listed. */
  kept?: { table: Table | null },
) {
  let most = 0;
  for (const v of base[how.layer]) if (v > most) most = v;
  const r: Reaching<P, M, D> = {
    how,
    w: sp.w,
    h: sp.h,
    base,
    rules,
    kept: kept ?? null,
    radix: most + 1,
    packs: (most + 1) ** sp.h <= 2 ** 48,
    codes: new Float64Array(sp.w),
    swept: null,
    made: false,
  };
  return {
    /** A line from the board, a proof that none finishes, or neither past
     * the budget. */
    find: (): SearchOutcome<M> => {
      if (tableOf(r) === null) return { kind: "out-of-reach" };
      const line = lineOf(r, base);
      return line === null
        ? { kind: "lost" }
        : { kind: "found", line: line.map((s) => s.move) };
    },
    sorts: () => sorts(r),
    distance: (p: P) => distance(r, p),
    get size() {
      return tableOf(r)?.ids.size ?? null;
    },
    get live() {
      return tableOf(r)?.dist.reduce((n, d) => n + (d >= 0 ? 1 : 0), 0) ?? null;
    },
    factsOf: (line: readonly M[], allowance: number) => factsOf(r, line, allowance),
  };
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: ReachesMove): Planner<PositionState<P, B>, M> {
  // The sweep of each game's board, kept while the board is: its next hint is
  // asked of a position the sweep listed.
  const kept = new WeakMap<object, { table: Table | null }>();
  const on = (s: PositionState<P, B>) => {
    const memo = kept.get(s.board) ?? { table: null };
    kept.set(s.board, memo);
    return reacher<P, M, D>(how, cx.spaceOf(s), s.position, cx.rulesOf(s), memo);
  };
  return {
    finds: true,
    aims: "fewest",
    plan(s) {
      const planner = on(s);
      const found = planner.find();
      if (found.kind !== "found") return searchRefusal(found);
      const [move] = found.line;
      // A finished board, which the midend answers before asking.
      if (move === undefined) return [];
      // One rival is all a judging has to settle.
      return [{ move, facts: planner.factsOf(found.line, 1) }];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(),
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
  };
}

export const reachesPlanner: Builder<ReachesMove> = build;

export const reachesSorter: Sorter<ReachesMove> =
  (how, { sp, rules }) =>
  (position) =>
    reacher(how, sp, position, rules).sorts();
