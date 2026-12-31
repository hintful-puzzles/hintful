/**
 * The planner `folds`: for a game whose every move takes two places holding
 * values, sets one from the two and empties the other (Numgame's
 * combinations), every value the values on the board can make, and a
 * shortest line of moves to the one `finish` asks for.
 *
 * Upstream's `numgame.c` searches breadth-first over sets of numbers. This
 * organizes the same search by subset, as the hand-written Numgame's solver
 * did (`add-numgame-ts-port` design D3 and D4): a value made from `k` places
 * always takes `k - 1` moves, so the values made by using *all* of each
 * subset, smallest subsets first, give the fewest moves to every value at
 * once. That is exhaustive, so a board it finds no line from is proved lost.
 *
 * What two values make is read off the compiled moves, played on two places
 * of an otherwise empty board, so the description is the only copy of the
 * arithmetic; a pair met again is not played again.
 */

import type { Relation } from "../../contract/hint-words.ts";
import { claimRelation, judgeRivals } from "../../hint/rival-judging.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import { namedMove } from "../named-move.ts";
import { type Layers, mapLayers, type PositionRules } from "../position-runtime.ts";
import type { SearchOutcome } from "../search/search-outcome.ts";
import { searchRefusal, solveBySearch } from "../search/search-outcome.ts";
import type { Builder } from "./planner.ts";

/** The moves `folds` plans: those of the pick `folds`, which bind the two
 * places `binders` and are its buttons' moves in their order, each shown as
 * its sign; the layer of values they fold; and the value `finish` asks for
 * on some place, read off the board's sizes. */
export interface FoldsMove {
  readonly folds: string;
  readonly layer: string;
  readonly binders: readonly [string, string];
  readonly moves: readonly string[];
  readonly signs: readonly string[];
  /** The value `finish` asks for, of the board's space and what is dealt. */
  goal(sp: GridSpace, dealt: never): number;
}

/** What the planner says of the first move of a line, as the facts of the
 * `folds` planner (`planners.ts`) hold them. */
interface FoldsFacts {
  /** The moves the line has, this one included. */
  readonly left: number;
  /** How many moves from the board start a line as short, each counted once
   * for each board it leaves: this one and the rivals judged to. */
  readonly ways: number;
  readonly verdict: "unsettled" | "none" | "every" | "only" | "onlyThese" | "alsoThese";
  /** The sign of the move's button. */
  readonly sign: string;
  /** The value the move makes. */
  readonly makes: number;
  readonly relation: Relation | null;
}

/** How one value of a subset is made: move `move` on `a`, made from the
 * subset `left`, and `b`, from `right`, with `a` on the place the two were
 * played from first. A single value is made by being there, and has none. */
interface Made {
  readonly left: number;
  readonly a: number;
  readonly move: number;
  readonly right: number;
  readonly b: number;
}

/** A line of moves, as a tree over the places on the board. */
type Expr =
  | { readonly kind: "value"; readonly value: number; readonly place: number }
  | {
      readonly kind: "fold";
      readonly value: number;
      readonly a: Expr;
      readonly move: number;
      readonly b: Expr;
    };

function bitCount(mask: number): number {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n++;
  return n;
}

/** What two values make, by each of `how`'s moves, the larger first. */
type Combine = (x: number, y: number) => readonly { move: number; value: number }[];

/**
 * What two values make by the compiled moves: each move played on a board
 * whose first place holds the larger, its second the smaller and every other
 * place nothing, binding the two either way round; the value is the one of
 * the two places the move leaves holding one. A move that leaves both or
 * neither is no fold, and throws.
 */
function combiner<P extends Layers, M extends { readonly move: string }>(
  how: FoldsMove,
  rules: PositionRules<P, M, string>,
  base: P,
): Combine {
  const scratch = mapLayers(base, (values) => values.slice().fill(0));
  const values = scratch[how.layer];
  const [p, q] = how.binders;
  const bindings = how.moves.flatMap((move, k) =>
    [
      [0, 1],
      [1, 0],
    ].map(([x, y]) => ({ k, m: namedMove<M>(move, { [p]: x, [q]: y }) })),
  );
  const known = new Map<number, Map<number, { move: number; value: number }[]>>();
  return (x, y) => {
    let row = known.get(x);
    if (row === undefined) {
      row = new Map();
      known.set(x, row);
    }
    const had = row.get(y);
    if (had !== undefined) return had;
    values[0] = x;
    values[1] = y;
    const out: { move: number; value: number }[] = [];
    for (const { k, m } of bindings) {
      if (!rules.legal(scratch, m)) continue;
      const after = rules.play(scratch, m)[how.layer];
      if ((after[0] === 0) === (after[1] === 0))
        throw new Error(`folds: ${how.moves[k]} on ${x} and ${y} leaves no one place`);
      out.push({ move: k, value: after[0] || after[1] });
    }
    row.set(y, out);
    return out;
  };
}

/**
 * Everything the values in `places` can make. `values[i]` is the value in
 * place `places[i]`; a subset is a bit mask over that list.
 */
class Reach {
  /** For each subset, the values made by using all of it. */
  private readonly made: Map<number, Made | null>[];

  constructor(
    readonly values: readonly number[],
    readonly places: readonly number[],
    combine: Combine,
  ) {
    const n = values.length;
    const made: Map<number, Made | null>[] = [];
    // Subsets in order of size, so each split's halves are already done.
    const masks = Array.from({ length: (1 << n) - 1 }, (_, i) => i + 1).sort(
      (x, y) => bitCount(x) - bitCount(y) || x - y,
    );
    for (const mask of masks) {
      const out = new Map<number, Made | null>();
      made[mask] = out;
      if (bitCount(mask) === 1) {
        out.set(values[31 - Math.clz32(mask)], null);
        continue;
      }
      // Each split once: the half holding the lowest member is `first`.
      const low = mask & -mask;
      for (let first = (mask - 1) & mask; first > 0; first = (first - 1) & mask) {
        if ((first & low) === 0) continue;
        const second = mask ^ first;
        for (const x of made[first].keys()) {
          for (const y of made[second].keys()) {
            const [left, a, right, b] =
              x >= y ? [first, x, second, y] : [second, y, first, x];
            for (const { move, value } of combine(a, b))
              if (!out.has(value)) out.set(value, { left, a, move, right, b });
          }
        }
      }
    }
    this.made = made;
  }

  /** The smallest subset that makes `target`, the lowest mask among equals,
   * or `null` where nothing does. */
  private subsetFor(target: number): number | null {
    let best: number | null = null;
    for (let mask = 1; mask < this.made.length; mask++) {
      if (!this.made[mask].has(target)) continue;
      if (best === null || bitCount(mask) < bitCount(best)) best = mask;
    }
    return best;
  }

  /** The fewest moves that make `target`, or `null` where none do. */
  fewest(target: number): number | null {
    const mask = this.subsetFor(target);
    return mask === null ? null : bitCount(mask) - 1;
  }

  /** Every value that can be made, with the fewest moves each needs. */
  all(): Map<number, number> {
    const out = new Map<number, number>();
    for (let mask = 1; mask < this.made.length; mask++) {
      const moves = bitCount(mask) - 1;
      for (const v of this.made[mask].keys()) {
        const known = out.get(v);
        if (known === undefined || moves < known) out.set(v, moves);
      }
    }
    return out;
  }

  /** A line making `target` in the fewest moves, or `null`. */
  expression(target: number): Expr | null {
    const mask = this.subsetFor(target);
    return mask === null ? null : this.build(mask, target);
  }

  private build(mask: number, value: number): Expr {
    const how = this.made[mask].get(value);
    if (how === undefined) throw new Error(`folds: ${value} is not made by ${mask}`);
    if (how === null)
      return { kind: "value", value, place: this.places[31 - Math.clz32(mask)] };
    return {
      kind: "fold",
      value,
      a: this.build(how.left, how.a),
      move: how.move,
      b: this.build(how.right, how.b),
    };
  }
}

type FoldExpr = Expr & { kind: "fold" };
type ValueExpr = Expr & { kind: "value" };

/** What the values on `at`'s `layer` make by `combine`. */
function reachOn<P extends Layers>(
  layer: string,
  at: P,
  combine: ReturnType<typeof combiner>,
): Reach {
  const values: number[] = [];
  const places: number[] = [];
  at[layer].forEach((v, place) => {
    if (v === 0) return;
    values.push(v);
    places.push(place);
  });
  return new Reach(values, places, combine);
}

/** Move `k` on the places `x` and `y` of `at`, bound either way round, that
 * makes `value`, and the place it lands the value on. */
function foldOn<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(
  how: FoldsMove,
  rules: PositionRules<P, M, D>,
  at: P,
  k: number,
  [x, y]: readonly [number, number],
  value: number,
) {
  const [p, q] = how.binders;
  for (const [s, t] of [
    [x, y],
    [y, x],
  ]) {
    const m = namedMove<M>(how.moves[k], { [p]: s, [q]: t });
    if (!rules.legal(at, m)) continue;
    const after = rules.play(at, m);
    const into = after[how.layer][s] === 0 ? t : s;
    if (after[how.layer][into] === value) return { m, after, into };
  }
  throw new Error(`folds: ${how.moves[k]} on places ${x} and ${y} makes no ${value}`);
}

/**
 * The fold of `e` to make first: of those whose two values are on the board
 * already, the one whose first operand is the biggest, the first in the order
 * the line is played between equals. Any of them leaves a line one move
 * shorter, so which one is the hint's choice to make.
 */
function firstFold(e: FoldExpr): FoldExpr & { a: ValueExpr; b: ValueExpr } {
  let best = e;
  let found = false;
  const visit = (n: Expr): void => {
    if (n.kind === "value") return;
    visit(n.a);
    visit(n.b);
    if (n.a.kind !== "value" || n.b.kind !== "value") return;
    if (!found || n.a.value > best.a.value) best = n;
    found = true;
  };
  visit(e);
  const { a, b } = best;
  if (a.kind !== "value" || b.kind !== "value")
    throw new Error("folds: a line with no fold of two values on the board");
  return { ...best, a, b };
}

/** A board as the player sees it: the values on it, wherever they stand. */
function keyOf<P extends Layers>(layer: string, at: P): string {
  return Array.from(at[layer].filter((v) => v !== 0))
    .sort((x, y) => x - y)
    .join(",");
}

/** The other ways to start than the one that leaves `after`: the boards the
 * moves on `base` leave, one of each. */
function rivalStarts<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(layer: string, rules: PositionRules<P, M, D>, base: P, after: P): P[] {
  const own = keyOf(layer, after);
  const starts = new Map<string, P>();
  for (const r of rules.moves(base)) {
    const board = rules.play(base, r);
    const key = keyOf(layer, board);
    if (key !== own && !starts.has(key)) starts.set(key, board);
  }
  return [...starts.values()];
}

/** How many of the other `rivals` finish as soon, by what was claimed. */
function waysBeside(
  claim: ReturnType<typeof judgeRivals>["claim"],
  rivals: number,
): number {
  if (claim.kind === "every") return rivals;
  return claim.kind === "onlyThese" || claim.kind === "alsoThese"
    ? claim.goods.length
    : 0;
}

export function folder<
  P extends Layers,
  M extends { readonly move: string },
  D extends string,
>(how: FoldsMove, base: P, rules: PositionRules<P, M, D>, goal: number) {
  const combine = combiner(how, rules, base);

  const reachOf = (at: P): Reach => reachOn(how.layer, at, combine);
  const fold = (at: P, k: number, x: number, y: number, value: number) =>
    foldOn(how, rules, at, k, [x, y], value);

  /** The moves that play `e` from `at`, the first operand's side first, and
   * the place and board they leave its value on. */
  const played = (e: Expr, at: P): { line: M[]; place: number; board: P } => {
    if (e.kind === "value") return { line: [], place: e.place, board: at };
    const a = played(e.a, at);
    const b = played(e.b, a.board);
    const { m, after, into } = fold(b.board, e.move, a.place, b.place, e.value);
    return { line: [...a.line, ...b.line, m], place: into, board: after };
  };

  const firstOf = (e: FoldExpr) => {
    const best = firstFold(e);
    return fold(base, best.move, best.a.place, best.b.place, best.value);
  };

  const expr = (): Expr | null => reachOf(base).expression(goal);

  /** A shortest line from the board, or the proof that none finishes. */
  const find = (): SearchOutcome<M> => {
    const e = expr();
    return e === null
      ? { kind: "lost" }
      : { kind: "found", line: played(e, base).line };
  };

  /** The move a hint makes, and what is said of it; none on a finished board,
   * and `null` where no line finishes. */
  const plan = ():
    | { readonly move: M; readonly facts: FoldsFacts }
    | "finished"
    | null => {
    const e = expr();
    if (e === null) return null;
    if (e.kind === "value") return "finished";
    const left = played(e, base).line.length;
    const { m, after, into } = firstOf(e);
    const facts = {
      left,
      sign: how.signs[how.moves.indexOf(m.move)],
      makes: after[how.layer][into],
    };
    if (left === 1)
      return {
        move: m,
        facts: { ...facts, ways: 1, verdict: "unsettled", relation: null },
      };
    // The rivals are the other ways to start: each move on the board that
    // leaves a different board, judged by whether the goal is then one move
    // nearer. The search is exhaustive, so each rival is settled.
    const rivals = rivalStarts(how.layer, rules, base, after);
    const { claim } = judgeRivals(rivals, rivals.length, (board, allowance) => {
      allowance.left--;
      return reachOf(board).fewest(goal) === left - 1 ? "finishes" : "lost";
    });
    if (claim.kind === "unsettled")
      throw new Error("folds: a rival start was left unsettled");
    return {
      move: m,
      facts: {
        ...facts,
        ways: 1 + waysBeside(claim, rivals.length),
        verdict: claim.kind,
        relation: claimRelation(claim),
      },
    };
  };

  return {
    find,
    plan,
    /** The fewest moves that make the goal, or `null` where none do. */
    fewest: (): number | null => reachOf(base).fewest(goal),
    /** Every value the board can make, with the fewest moves each needs. */
    values: (): Map<number, number> => reachOf(base).all(),
  };
}

/** The hint is the first fold of a shortest line; Solve is the whole line. The
 * search is exhaustive, so it proves a board lost where it finds none. */
export const foldsPlanner: Builder<FoldsMove> = (cx, how) => {
  const on = (s: Parameters<typeof cx.rulesOf>[0]) =>
    folder(
      how,
      s.position,
      cx.rulesOf(s),
      how.goal(cx.spaceOf(s), s.board.dealt as never),
    );
  return {
    finds: true,
    aims: "fewest",
    plan(s) {
      const planned = on(s).plan();
      if (planned === null) return searchRefusal({ kind: "lost" });
      // A finished board, which the midend answers before asking.
      return planned === "finished" ? [] : [planned];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => on(from).find(),
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
    canFinish: (s) => on(s).fewest() !== null,
  };
};
