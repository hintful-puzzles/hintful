/**
 * The planner `unhooks`: the first move of a short line that finishes a board of
 * hooked ropes (`hooked-ropes/search.ts`), every rope taken out or every end
 * brought home, and what that move does on the board: a free rope taken out, or
 * the ropes a move of an end frees, the socket it reaches or clears, the hook it
 * lets go or the turn it takes out of a twist, or the hook it readies the next
 * move to let go.
 *
 * The search is best first and its line short, not proved shortest
 * (`openspec/specs/described-position/spec.md`, "The planner unhooks plans a
 * board of hooked ropes by its search"), so no fact claims a fewest.
 */

import type { PositionState } from "../board.ts";
import {
  freeRopes,
  type HookedBoard,
  hooked,
  timesCrossed,
} from "../hooked-ropes/board.ts";
import { hookedOf, type RopeLayers, taskOf } from "../hooked-ropes/layers.ts";
import { endMoves, moveEnd } from "../hooked-ropes/moves.ts";
import { finishing, isTakeOut, played, type RopeMove } from "../hooked-ropes/search.ts";
import type { Homes } from "../hooked-ropes/task.ts";
import { type NamedMove, namedMove } from "../named-move.ts";
import type { Layers } from "../position-runtime.ts";
import { searchRefusal, solveBySearch } from "../search/search-outcome.ts";
import type { Builder, Planner, PlannerContext } from "./planner.ts";

/** The move `unhooks` plans, which carries a peg from the hole `from` binds
 * to the empty one `to` binds; the move `takes`, which takes out the rope
 * whose ends' holes `from` and `to` bind; the board's layers, as the ID's
 * `ropes` segment names them; and how many moves the search may bring to rest
 * (`finishing`), at least. */
export interface UnhooksMove extends RopeLayers {
  readonly unhooks: string;
  readonly takes: string;
  readonly from: string;
  readonly to: string;
  readonly budget: number;
}

/** What the planner says of the first move of a line, as the facts of the
 * `unhooks` planner (`planners.ts`) hold them. */
interface UnhooksFacts {
  readonly takesOut: boolean;
  readonly left: number;
  readonly freed: readonly number[];
  readonly comesOff: boolean;
  readonly home: boolean;
  readonly clears: boolean;
  readonly unhooked: readonly number[];
  readonly unwound: readonly number[];
  readonly readied: readonly number[];
  readonly empties: boolean;
}

/** How many moves of an end the search may lay at least, however few positions
 * its budget is. A position costs by the moves laid from it, a tenth as many on
 * a board of 4 by 4 as on one of 6 by 8, and with ends that cannot be moved a
 * small board played far from its deal is the one that takes most: of 160 such,
 * 8 took between 400 positions and 1,100, a second at most. */
const LAID = 120_000;

/** How many positions the search may bring to rest from `board`: `budget`, or
 * as many as {@link LAID} moves are laid from. */
const reachOf = (board: HookedBoard, budget: number): number =>
  Math.max(budget, Math.ceil(LAID / Math.max(1, endMoves(board).length)));

/** The holes of rope `r` on `board`. */
const holesOf = (board: HookedBoard, r?: number): readonly number[] =>
  r === undefined ? [] : [...(board.ropes[r]?.ends ?? [])];

/** The holes of every rope of `ropes` on `board`. */
const holesOfAll = (board: HookedBoard, ropes: readonly number[]): readonly number[] =>
  ropes.flatMap((r) => holesOf(board, r));

/** What a take-out says: nothing but that it is one. */
const TAKES_OUT: UnhooksFacts = {
  takesOut: true,
  left: 0,
  freed: [],
  comesOff: false,
  home: false,
  clears: false,
  unhooked: [],
  unwound: [],
  readied: [],
  empties: false,
};

/** What a move from hole `left`, of rope `a`, readies `next` for, the move
 * after it on `board`: the other ropes whose last hook on each other, or on
 * `a`, that lets go, by their holes, and whether it goes to the hole left. */
function readiedFor(
  board: HookedBoard,
  a: number,
  left: number,
  next: RopeMove | null,
): Pick<UnhooksFacts, "readied" | "empties"> {
  if (next === null || isTakeOut(next)) return { readied: [], empties: false };
  const laid = played(board, next);
  const from = board.ropes.flatMap((r, b) =>
    r !== null &&
    b !== next.rope &&
    hooked(board, next.rope, b) &&
    !hooked(laid, next.rope, b)
      ? [b]
      : [],
  );
  const readied = from.length === 0 ? [] : [next.rope, ...from].filter((r) => r !== a);
  return {
    readied: holesOfAll(board, readied),
    empties: next.to === left,
  };
}

/** The ropes that are free on `laid` and were not on `before`, where the ropes
 * are to be taken out: where they are not, a rope under none is nothing won. */
function freedBy(
  homes: Homes | null,
  before: HookedBoard,
  laid: HookedBoard,
): readonly number[] {
  if (homes !== null) return [];
  const wasFree = new Set(freeRopes(before));
  return freeRopes(laid).filter((r) => !wasFree.has(r));
}

/** What `move` does on `before`, the first of a line with `left` moves of
 * an end, `next` the one after it. */
function factsOf(
  homes: Homes | null,
  before: HookedBoard,
  move: RopeMove,
  left: number,
  next: RopeMove | null,
): UnhooksFacts {
  if (isTakeOut(move)) return TAKES_OUT;
  const laid = moveEnd(before, move);
  if (typeof laid === "string") throw new Error(`unhooks: a move refused: ${laid}`);
  const a = move.rope;
  const from = holesOf(before, a)[move.end];
  const of = homes?.[from] ?? -1;
  const freed = freedBy(homes, before, laid);
  const others = before.ropes.flatMap((r, b) => (r !== null && b !== a ? [b] : []));
  // A pair wound round each other more than once stays hooked when one
  // turn comes out, so that is told apart from letting go.
  const was = others.filter((b) => hooked(before, a, b));
  const unhooked = was.filter((b) => !hooked(laid, a, b));
  const times = (at: HookedBoard, b: number) => timesCrossed(at, a, b);
  const unwound = was.find(
    (b) => hooked(laid, a, b) && times(laid, b) < times(before, b),
  );
  return {
    takesOut: false,
    left,
    freed: holesOfAll(
      before,
      freed.filter((r) => r !== a),
    ),
    comesOff: freed.includes(a),
    home: homes?.[move.to] === a,
    clears: of >= 0 && of !== a,
    unhooked: holesOfAll(before, unhooked),
    unwound: holesOf(before, unwound),
    ...readiedFor(laid, a, from, next),
  };
}

/** `line`, from `board`, as the moves of the description `how` names: each
 * carries the peg of its end, or takes out a rope by its two holes, made on
 * the board the one before leaves. */
function described<M extends NamedMove>(
  how: UnhooksMove,
  board: HookedBoard,
  line: readonly RopeMove[],
): M[] {
  const out: M[] = [];
  let at = board;
  for (const m of line) {
    const rope = at.ropes[isTakeOut(m) ? m.takeOut : m.rope];
    if (rope === null) throw new Error("unhooks: a move of a rope already taken out");
    out.push(
      isTakeOut(m)
        ? namedMove(how.takes, { [how.from]: rope.ends[0], [how.to]: rope.ends[1] })
        : namedMove(how.unhooks, { [how.from]: rope.ends[m.end], [how.to]: m.to }),
    );
    at = played(at, m);
  }
  return out;
}

function build<
  P extends Layers,
  M extends { readonly move: string },
  B,
  D extends string,
>(cx: PlannerContext<P, M, B, D>, how: UnhooksMove): Planner<PositionState<P, B>, M> {
  /** The line from `s` and what its first move does, or why there is none. */
  const find = (s: PositionState<P, B>) => {
    const board = hookedOf(
      cx.spaceOf(s).w,
      s.position[how.pegs],
      s.position[how.tangle],
    );
    const task = taskOf(how, s.position);
    const found = finishing(board, reachOf(board, how.budget), task);
    if (found.kind !== "found") return { found, facts: null };
    const [first] = found.line;
    const ends = found.line.filter((m) => !isTakeOut(m)).length;
    return {
      found: {
        kind: "found",
        line: described<M>(how, board, found.line),
      } as const,
      facts:
        first === undefined
          ? null
          : factsOf(task.homes, board, first, ends, found.line[1] ?? null),
    };
  };
  return {
    finds: true,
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
