/**
 * The planner `unhooks`: the first move of a short line that takes every
 * rope out of a board of hooked ropes (`hooked-ropes-search.ts`), and what
 * that move does on the board: a free rope taken out, or the ropes a move of
 * an end frees, the hook it lets go or the turn it takes out of a twist, the
 * rope it lays itself over, or the hook it readies the next move to let go.
 *
 * The search is best first and its line short, not proved shortest
 * (`openspec/changes/add-knots/design.md` § "The hint"), so no fact claims a
 * fewest.
 */

import { searchRefusal, solveBySearch } from "../../hint/search-outcome.ts";
import type { Layers } from "../../solve/position-runtime.ts";
import type { PositionState } from "../board.ts";
import { freeRopes, type HookedBoard, moveEnd } from "../hooked-ropes.ts";
import { hookedOf } from "../hooked-ropes-layers.ts";
import {
  clearing,
  isTakeOut,
  played,
  type RopeMove,
  ShapeMemo,
} from "../hooked-ropes-search.ts";
import type { Builder, Planner, PlannerContext } from "./planner.ts";

/** The move `unhooks` plans, which carries a peg from the hole `from` binds
 * to the empty one `to` binds; the move `takes`, which takes out the rope
 * whose ends' holes `from` and `to` bind; the layers of the pegs and the
 * tangle, as the ID's `ropes` segment names them; and how many positions the
 * search may take. */
export interface UnhooksMove {
  readonly unhooks: string;
  readonly takes: string;
  readonly from: string;
  readonly to: string;
  readonly pegs: string;
  readonly tangle: string;
  readonly budget: number;
}

/** What the planner says of the first move of a line, as the facts of the
 * `unhooks` planner (`planners.ts`) hold them; a rope is told by its two
 * holes. */
interface UnhooksFacts {
  readonly takesOut: boolean;
  readonly left: number;
  readonly freed: number;
  readonly freedAt: readonly number[];
  readonly comesOff: boolean;
  readonly unhooked: number;
  readonly unhookedAt: readonly number[];
  readonly unwound: boolean;
  readonly unwoundAt: readonly number[];
  readonly liesOver: boolean;
  readonly liesOverAt: readonly number[];
  readonly readied: number;
  readonly readiedAt: readonly number[];
  readonly empties: boolean;
}

/** How many contacts rope `a` holds with rope `b`. */
const contacts = (board: HookedBoard, a: number, b: number): number =>
  board.ropes[a]?.hooks.filter((h) => h.rope === b).length ?? 0;

/** The holes of rope `r` on `board`. */
const holesOf = (board: HookedBoard, r?: number): readonly number[] =>
  r === undefined ? [] : [...(board.ropes[r]?.ends ?? [])];

/** What a take-out says: nothing but that it is one. */
const TAKES_OUT: UnhooksFacts = {
  takesOut: true,
  left: 0,
  freed: 0,
  freedAt: [],
  comesOff: false,
  unhooked: 0,
  unhookedAt: [],
  unwound: false,
  unwoundAt: [],
  liesOver: false,
  liesOverAt: [],
  readied: 0,
  readiedAt: [],
  empties: false,
};

/** What a move from hole `left`, of rope `a`, readies `next` for, the move
 * after it on `board`: the other ropes whose last hook on each other, or on
 * `a`, that lets go, and whether it goes to the hole left. */
function readiedFor(
  board: HookedBoard,
  a: number,
  left: number,
  next: RopeMove | null,
  memo: ShapeMemo,
): Pick<UnhooksFacts, "readied" | "readiedAt" | "empties"> {
  if (next === null || isTakeOut(next))
    return { readied: 0, readiedAt: [], empties: false };
  const laid = played(board, next, memo);
  const holds = (at: HookedBoard, b: number) => contacts(at, next.rope, b) > 0;
  const from = board.ropes.flatMap((_, b) =>
    holds(board, b) && !holds(laid, b) ? [b] : [],
  );
  const readied = from.length === 0 ? [] : [next.rope, ...from].filter((r) => r !== a);
  return {
    readied: readied.length,
    readiedAt: readied.flatMap((r) => holesOf(board, r)),
    empties: next.to === left,
  };
}

/** What `move` does on `before`, the first of a line with `left` moves of
 * an end, `next` the one after it. */
function factsOf(
  before: HookedBoard,
  move: RopeMove,
  left: number,
  next: RopeMove | null,
  memo: ShapeMemo,
): UnhooksFacts {
  if (isTakeOut(move)) return TAKES_OUT;
  const laid = moveEnd(before, move, memo.taut);
  if (typeof laid === "string") throw new Error(`unhooks: a move refused: ${laid}`);
  const a = move.rope;
  const was = holesOf(before, a);
  const wasFree = new Set(freeRopes(before, memo.taut));
  const freed = freeRopes(laid, memo.taut).filter((r) => !wasFree.has(r));
  const others = before.ropes.flatMap((r, b) => (r !== null && b !== a ? [b] : []));
  // A pair wound round each other more than once stays hooked when one
  // turn comes out, so that is told apart from letting go.
  const loosened = others.filter((b) => contacts(laid, a, b) < contacts(before, a, b));
  const unhooked = loosened.filter((b) => contacts(laid, a, b) === 0);
  const unwound = loosened.find((b) => contacts(laid, a, b) > 0);
  // A rope it did not cross, which it now crosses on top, hooked on neither.
  const pair =
    (a2: number, b2: number) =>
    ([p, q]: readonly [number, number]) =>
      (p === a2 && q === b2) || (p === b2 && q === a2);
  const crossedBefore = memo.of(before).crossing;
  const crossedAfter = memo.of(laid).crossing;
  const over = others.find(
    (b) =>
      contacts(laid, a, b) === 0 &&
      !crossedBefore.some(pair(a, b)) &&
      crossedAfter.some(pair(a, b)) &&
      laid.above[a][b],
  );
  return {
    takesOut: false,
    left,
    freed: freed.filter((r) => r !== a).length,
    freedAt: freed.filter((r) => r !== a).flatMap((r) => holesOf(before, r)),
    comesOff: freed.includes(a),
    unhooked: unhooked.length,
    unhookedAt: unhooked.flatMap((r) => holesOf(before, r)),
    unwound: unwound !== undefined,
    unwoundAt: holesOf(before, unwound),
    liesOver: over !== undefined,
    liesOverAt: holesOf(before, over),
    ...readiedFor(laid, a, move.end === 0 ? was[0] : was[1], next, memo),
  };
}

/** `line`, from `board`, as the moves of the description `how` names: each
 * carries the peg of its end, or takes out a rope by its two holes, made on
 * the board the one before leaves. */
function described<M>(
  how: UnhooksMove,
  board: HookedBoard,
  line: readonly RopeMove[],
  memo: ShapeMemo,
): M[] {
  const out: M[] = [];
  let at = board;
  for (const m of line) {
    const rope = at.ropes[isTakeOut(m) ? m.takeOut : m.rope];
    if (rope === null) throw new Error("unhooks: a move of a rope already taken out");
    out.push(
      (isTakeOut(m)
        ? { move: how.takes, [how.from]: rope.ends[0], [how.to]: rope.ends[1] }
        : { move: how.unhooks, [how.from]: rope.ends[m.end], [how.to]: m.to }) as M,
    );
    at = played(at, m, memo);
  }
  return out;
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: UnhooksMove): Planner<PositionState<P, B>, M> {
  // The shapes of each game's boards, kept while the board is: a walk's next
  // hint is asked of a position the search before it met.
  const memos = new WeakMap<object, ShapeMemo>();
  /** The line from `s` and what its first move does, or why there is none. */
  const find = (s: PositionState<P, B>) => {
    const memo = memos.get(s.board) ?? new ShapeMemo();
    memos.set(s.board, memo);
    const board = hookedOf(
      cx.spaceOf(s).w,
      s.position[how.pegs],
      s.position[how.tangle],
    );
    const found = clearing(board, how.budget, memo);
    if (found.kind !== "found") return { found, facts: null };
    const [first] = found.line;
    const ends = found.line.filter((m) => !isTakeOut(m)).length;
    return {
      found: {
        kind: "found",
        line: described<M>(how, board, found.line, memo),
      } as const,
      facts:
        first === undefined
          ? null
          : factsOf(board, first, ends, found.line[1] ?? null, memo),
    };
  };
  return {
    plan(s) {
      const { found, facts } = find(s);
      if (found.kind !== "found") return searchRefusal(found);
      // A finished board, which the midend answers before asking, has no
      // facts.
      return facts === null ? [] : [{ move: found.line[0], facts }];
    },
    solve: (start, s) =>
      solveBySearch(
        start,
        s,
        (from) => find(from).found,
        (from, line) => (from === s ? { line } : { line, restart: true }),
      ),
  };
}

export const unhooksPlanner: Builder<UnhooksMove> = build;
