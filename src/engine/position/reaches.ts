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
 * the compiled one is within the bound a deal is held to.
 */

import type { Relation } from "../contract/hint-words.ts";
import { bestBy } from "../hint/best-by.ts";
import { type Allowance, judgeRivals, type Verdict } from "../hint/rival-judging.ts";
import type { SearchOutcome } from "../hint/search-outcome.ts";
import type { GridSpace } from "../solve/describe-runtime.ts";
import type { Layers, PositionRules } from "../solve/position-runtime.ts";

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
  /** `only` where the one other move there is leads to a position that cannot
   * finish, else `unsettled`. */
  readonly verdict: "unsettled" | "only";
  /** The cells that other move changes. */
  readonly rival: readonly number[];
  readonly relation: Relation | null;
}

/** What a move allowed from a position leaves, and the position it reaches. */
interface Step<P, M> {
  readonly move: M;
  readonly board: P;
}

export function reacher<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: ReachesMove, sp: GridSpace, base: P, rules: PositionRules<P, M, D>) {
  const { w, h } = sp;
  const colOf = (c: number): number => c % w;
  const binder = (m: M, name: string): number =>
    (m as unknown as Readonly<Record<string, number>>)[name];

  /** A position's key: its columns, each read bottom up, in order. */
  const key = (p: P): string => {
    const values = p[how.layer];
    const cols: string[] = [];
    for (let x = 0; x < w; x++) {
      let col = "";
      for (let y = h - 1; y >= 0; y--)
        col += String.fromCharCode(48 + values[y * w + x]);
      cols.push(col);
    }
    return cols.sort().join(",");
  };

  /** The moves a position allows, in order of the column they take from and
   * then the one they land in. */
  const movesOf = (p: P): Step<P, M>[] =>
    rules
      .moves(p)
      .sort(
        (a, b) =>
          colOf(binder(a, how.from)) - colOf(binder(b, how.from)) ||
          colOf(binder(a, how.to)) - colOf(binder(b, how.to)),
      )
      .map((move) => ({ move, board: rules.play(p, move) }));

  /** The distance of every position reached from `base` that can finish, by
   * key, and how many were reached; null past the budget. */
  const table = ((): { dist: Map<string, number>; size: number } | null => {
    const ids = new Map<string, number>();
    const keys: string[] = [];
    const parents: number[][] = [];
    const queue: P[] = [];
    const finished: number[] = [];
    const visit = (p: P): number => {
      const k = key(p);
      const known = ids.get(k);
      if (known !== undefined) return known;
      const id = keys.length;
      ids.set(k, id);
      keys.push(k);
      parents.push([]);
      queue.push(p);
      if (rules.finished(p)) finished.push(id);
      return id;
    };
    visit(base);
    for (let head = 0; head < queue.length; head++) {
      if (keys.length > how.budget) return null;
      for (const { board } of movesOf(queue[head])) {
        const child = visit(board);
        if (child !== head) parents[child].push(head);
      }
    }
    const dist = new Int32Array(keys.length).fill(-1);
    const back = [...finished];
    for (const id of finished) dist[id] = 0;
    for (let head = 0; head < back.length; head++) {
      const id = back[head];
      for (const parent of parents[id]) {
        if (dist[parent] >= 0) continue;
        dist[parent] = dist[id] + 1;
        back.push(parent);
      }
    }
    const out = new Map<string, number>();
    keys.forEach((k, id) => {
      if (dist[id] >= 0) out.set(k, dist[id]);
    });
    return { dist: out, size: keys.length };
  })();

  /** The fewest moves that finish `p`, or null where none does. `p` must be
   * reachable from the board this was built from. */
  const distance = (p: P): number | null => table?.dist.get(key(p)) ?? null;

  /** How many moves from `p` lead to a position that can still finish. */
  const liveRoom = (p: P): number =>
    movesOf(p).filter((s) => distance(s.board) !== null).length;

  /**
   * The moves that finish `p` in the fewest. Of those that bring the board one
   * move nearer, each is the one that leaves the most moves that can still
   * finish, the first in order on a tie: the player's room is the secondary
   * objective, a tie-break among equal gains. Each is so chosen from where the
   * last left the board, so the line from any position on it is the rest of it.
   */
  const lineOf = (p: P): Step<P, M>[] | null => {
    const start = distance(p);
    if (start === null) return null;
    let d: number = start;
    const out: Step<P, M>[] = [];
    let at = p;
    while (d > 0) {
      const nearer = movesOf(at).filter((s) => distance(s.board) === d - 1);
      const best = bestBy(nearer, (s) => liveRoom(s.board));
      if (best === null)
        throw new Error("reaches: a position the sweep measured has no move nearer");
      out.push(best.item);
      at = best.item.board;
      d--;
    }
    return out;
  };

  /** A line from the board, a proof that none finishes, or neither past the
   * budget. */
  const find = (): SearchOutcome<M> => {
    if (table === null) return { kind: "out-of-reach" };
    const line = lineOf(base);
    return line === null
      ? { kind: "lost" }
      : { kind: "found", line: line.map((s) => s.move) };
  };

  /** Whether column `x` of `p` is full of one value. */
  const full = (p: P, x: number): boolean => {
    const values = p[how.layer];
    const v = values[(h - 1) * w + x];
    if (v === 0) return false;
    for (let y = 0; y < h; y++) if (values[y * w + x] !== v) return false;
    return true;
  };
  const empty = (p: P, x: number): boolean => {
    const values = p[how.layer];
    for (let y = 0; y < h; y++) if (values[y * w + x] !== 0) return false;
    return true;
  };

  /** The cells whose value `m` changes on `p`. */
  const changed = (p: P, after: P): number[] => {
    const was = p[how.layer];
    const now = after[how.layer];
    return Array.from(was.keys()).filter((c) => was[c] !== now[c]);
  };

  /** What is said of the first move of `line`, set against the other moves
   * from the board. `allowance` is what judging the rival may draw on. */
  const factsOf = (line: readonly M[], allowance: number): ReachesFacts => {
    const [first, ...rest] = line;
    const p = base;
    const after = rules.play(p, first);
    const source = colOf(binder(first, how.from));
    const target = colOf(binder(first, how.to));

    // The next move that touches the source, or the target, decides what the
    // line does with the pieces this one leaves there.
    const frees =
      !empty(after, source) &&
      (() => {
        for (const m of rest) {
          if (colOf(binder(m, how.from)) === source) return true;
          if (colOf(binder(m, how.to)) === source) return false;
        }
        return false;
      })();
    const starts =
      empty(p, target) &&
      (() => {
        let at = after;
        for (const m of rest) {
          if (colOf(binder(m, how.from)) === target) return false;
          at = rules.play(at, m);
          if (full(at, target)) return true;
        }
        return false;
      })();

    const mine = movesOf(p);
    const room = bestBy(mine, (s) => rules.moves(s.board).length);
    const same = (m: M) =>
      binder(m, how.from) === binder(first, how.from) &&
      binder(m, how.to) === binder(first, how.to);
    const roomiest = room?.alone === true && same(room.item.move);

    const rivals = mine.filter((s) => !same(s.move));
    const judged =
      rivals.length === 1
        ? judgeRivals(rivals, allowance, (r, left: Allowance): Verdict => {
            left.left--;
            return distance(r.board) === null ? "lost" : "finishes";
          })
        : null;
    const either = judged !== null && judged.claim.kind === "only";
    return {
      left: line.length,
      fills: full(after, target),
      frees,
      starts,
      roomiest,
      verdict: either ? "only" : "unsettled",
      rival: either ? changed(p, rivals[0].board) : [],
      relation:
        either && judged !== null && "relation" in judged.claim
          ? judged.claim.relation
          : null,
    };
  };

  return {
    find,
    distance,
    size: table?.size ?? null,
    live: table?.dist.size ?? null,
    factsOf,
  };
}
