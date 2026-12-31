/**
 * A start for a board of hooked ropes: straight ropes,
 * most of them short, laid at random at a random height order, then tangled a
 * move at random at a time, each kept or not by what it does for the tangle,
 * and dealt where the hooks block each other (`blocked.ts`), the
 * board is plain to read (`crowded` in `readable.ts`) and the
 * search (`search.ts`) clears it in as many moves of an end as its
 * ropes ask for ({@link leastLine}). A board the search cannot see through
 * from the start is one whose hint never helps.
 */

import { distance } from "../../board/plane.ts";
import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { need } from "../../contract/need.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import type { Point } from "../../contract/types.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { blockedHooks, type Hook, hooksIn, pinnedLegs } from "./blocked.ts";
import { crossed, freeRopes, type HookedBoard, type Rope } from "./board.ts";
import { socketGrid } from "./layers.ts";
import { type EndMove, endMoves, laidEnd, tightened, windsPast } from "./moves.ts";
import { bunched, crowded } from "./readable.ts";
import { finishing, isTakeOut } from "./search.ts";
import { mayMove, type RopeTask } from "./task.ts";

/** What a deal is asked for: the grid of sockets, and how many ropes. */
export interface HookedDeal {
  readonly w: number;
  readonly h: number;
  readonly ropes: number;
}

/** The fewest moves of an end the search's line has on a dealt board of
 * `ropes` ropes: one for each two ropes and one more. */
export const leastLine = (ropes: number): number => Math.floor(ropes / 2) + 1;

/** The most ropes a dealt board has free at the start: one in so many, none on
 * a small board. Nothing marks them, so on a large one they are there to be
 * found. */
export const mostFree = (ropes: number): number => Math.floor(ropes / 6);

/** How many holes of the grid a deal has for each rope at least: with fewer,
 * no tangle leaves a hook in the open, and a move finds hardly a hole. */
export const HOLES_A_ROPE = 4;

/** How far apart a rope's ends lie in a deal, in holes, but for a rope in so
 * many: ropes that all run across the board tangle in its middle. */
const REACH = 3.7;
const LONG_ROPES = 5;

/** Whether two holes are as near as a dealt rope's ends mostly are. */
export const within = (p: Point, q: Point): boolean => distance(p, q) <= REACH;

/** Two free sockets for each of `n` ropes, drawn from `sockets`, or `null`
 * where the last found none in reach. */
function endsFor(
  sockets: readonly Point[],
  n: number,
  rng: RandomState,
): [number, number][] | null {
  const left = sockets.map((_, s) => s);
  shuffle(left, rng);
  const out: [number, number][] = [];
  for (let rope = 0; rope < n; rope++) {
    const p = need(left.pop(), "a socket left for an end");
    const long = randomUpto(rng, LONG_ROPES) === 0;
    const at = left.findIndex((q) => long || within(sockets[p], sockets[q]));
    if (at < 0) return null;
    out.push([p, ...(left.splice(at, 1) as [number])]);
  }
  return out;
}

/** Straight ropes at random sockets, plain to read (`crowded`), at a random
 * height order. */
export function straightRopes(deal: HookedDeal, rng: RandomState): HookedBoard {
  const sockets = socketGrid(deal.w, deal.w * deal.h);
  const attempt = retryLimit("hooked-ropes: straight ropes plain to read");
  for (;;) {
    attempt();
    const ends = endsFor(sockets, deal.ropes, rng);
    if (ends === null) {
      drawRejected("hooked-ropes: straight ropes, an end with none in reach");
      continue;
    }
    const ropes = ends.map((e): Rope => ({ ends: e, bends: [] }));
    const rank = ropes.map((_, i) => i);
    shuffle(rank, rng);
    const crossings = crossed(sockets, ropes).map((c) => ({
      ...c,
      over: rank[c.a] < rank[c.b],
    }));
    const board = { sockets, ropes, crossings };
    const why = crowded(board);
    if (why === null) return board;
    drawRejected(`hooked-ropes: straight ropes, ${why}`);
  }
}

/** How many times two ropes of a deal cross at most: hooked once. A pair wound
 * twice is unwound by the same move made twice, which the owner's playtest
 * found tedious. */
export const DEALT_CROSSINGS = 2;

/** What a tangling is steered to: a rope's hook, a leg of a hook pinned
 * (`pinnedLegs`), a rope free past {@link mostFree}, and three ropes that crowd
 * one spot (`bunched`). */
const WORTH = { hook: 2, pinned: 1.2, free: -2, bunched: -1 / 3 };

/** How much worse a step may leave the tangle, in {@link WORTH}, to be taken
 * about one time in three: without any, a tangling soon comes to where no one
 * move betters it. */
const HEAT = 0.8;

/** How many steps a board of `ropes` ropes is tangled for: fewer the more
 * ropes there are, as a step then costs more. */
const stepsFor = (ropes: number): number => Math.ceil(6000 / ropes);

/** How far `board`'s tangle has come, to steer by. */
function worth(board: HookedBoard, hooks: readonly Hook[]): number {
  const free = freeRopes(board).length - mostFree(board.ropes.length);
  return (
    WORTH.hook * Math.min(hooks.length, board.ropes.length) +
    WORTH.pinned * pinnedLegs(board, hooks) +
    WORTH.free * Math.max(0, free) +
    WORTH.bunched * bunched(board)
  );
}

/** The moves of an end that can be moved that keep its rope's ends in reach. */
export const movesInReach = (board: HookedBoard, task: RopeTask): EndMove[] =>
  endMoves(board).filter((m) => {
    const other = need(board.ropes[m.rope], "a rope with an end to move").ends[
      1 - m.end
    ];
    return mayMove(task, m) && within(board.sockets[m.to], board.sockets[other]);
  });

/** Whether a step that betters a tangle by `gain` is taken: always where that is
 * no loss, and by {@link HEAT} the less often the more it loses. */
export const likelyTaken = (gain: number, rng: RandomState): boolean =>
  randomUpto(rng, 1 << 20) < Math.exp(gain / HEAT) * (1 << 20);

/** `board` after one of `moves` at random, or `null` where there is none, or it
 * leaves the board hard to read or winds a pair past {@link DEALT_CROSSINGS}. */
export function steppedBy(
  board: HookedBoard,
  moves: readonly EndMove[],
  rng: RandomState,
): HookedBoard | null {
  if (moves.length === 0) return null;
  const move = moves[randomUpto(rng, moves.length)];
  const after = tightened(laidEnd(board, move) as HookedBoard, [move.rope]);
  return windsPast(board, after, DEALT_CROSSINGS) || crowded(after) !== null
    ? null
    : after;
}

/** The search's budget to clear a board of the tangling (`finishing`): past the
 * boards it clears, which take a tenth of it, and a fraction of a hint's. */
const BUDGET = 100;

/** Whether the search clears `board` in as many moves of an end as its ropes
 * ask for. */
function clearsInRange(board: HookedBoard, task: RopeTask): boolean {
  const out = finishing(board, BUDGET, task);
  if (out.kind !== "found") {
    drawRejected("hooked-ropes: past the search");
    return false;
  }
  // The ropes' taking out is no part of the tangle's length.
  const moves = out.line.filter((m) => !isTakeOut(m)).length;
  return moves >= leastLine(board.ropes.length);
}

/** Whether `board` may be one to deal, as far as is told without a move: few
 * ropes free, hooks enough, and legs of them pinned. */
const promising = (board: HookedBoard, hooks: readonly Hook[]): boolean =>
  freeRopes(board).length <= mostFree(board.ropes.length) &&
  hooks.length >= leastLine(board.ropes.length) - 1 &&
  pinnedLegs(board, hooks) >= 1.5 * hooks.length;

/** A board a tangling came to, with how many of its hooks are blocked. */
interface Candidate {
  readonly board: HookedBoard;
  readonly blocked: number;
}

/** How many boards of a tangling the search is given at most, the dearest part
 * of a large deal; and how many steps lie between two of them, as boards nearer
 * than that are mostly past the search alike. */
const SEARCHED = 4;
const APART = 40;

/** Whether `blocked` of `hooks` hooks are enough to end a tangling: half, or
 * three on a board of many. */
const enough = (blocked: number, hooks: number): boolean =>
  blocked >= Math.min(3, hooks / 2);

/** What a round of tangling came to: a board to deal, or `null`, and the board
 * the next goes on from. */
interface Round {
  readonly dealt: HookedBoard | null;
  readonly board: HookedBoard;
}

/** A round of tangling from `start`: the first board it comes to with
 * {@link enough} hooks blocked, or else the one with most; of those the search
 * clears, given {@link SEARCHED} at most. */
function tangledFrom(start: HookedBoard, task: RopeTask, rng: RandomState): Round {
  let board = start;
  let now = worth(board, hooksIn(board));
  let kept: Candidate[] = [];
  let searches = 0;
  let last = -APART;
  for (let step = 0; step < stepsFor(start.ropes.length); step++) {
    const after = steppedBy(board, movesInReach(board, task), rng);
    if (after === null) continue;
    const hooks = hooksIn(after);
    const then = worth(after, hooks);
    if (!likelyTaken(then - now, rng)) continue;
    [board, now] = [after, then];
    if (!promising(board, hooks)) continue;
    // Only a board that betters one kept is worth the count.
    const least = 1 + (kept[SEARCHED - 1]?.blocked ?? 0);
    const blocked = blockedHooks(board, hooks, least, task);
    if (blocked < least) continue;
    kept = [...kept, { board, blocked }]
      .sort((p, q) => q.blocked - p.blocked)
      .slice(0, SEARCHED);
    if (!enough(blocked, hooks.length) || step - last < APART) continue;
    last = step;
    if (clearsInRange(board, task)) return { dealt: board, board };
    if (++searches === SEARCHED) return { dealt: null, board };
  }
  const left = kept.slice(0, SEARCHED - searches);
  return {
    dealt: left.find((c) => clearsInRange(c.board, task))?.board ?? null,
    board,
  };
}

/** How many rounds one tangling goes on for: a large board takes most of the
 * first to tangle at all, and a small one can come to where no move leads on. */
const ROUNDS = 3;

/** A board dealt as `deal` asks: straight ropes, tangled until their hooks
 * block each other, with no move of the ends `fixed`. */
export function hookedStart(
  deal: HookedDeal,
  rng: RandomState,
  fixed: RopeTask["fixed"] = [],
): HookedBoard {
  const task: RopeTask = { homes: null, fixed };
  const attempt = retryLimit("hooked-ropes: a tangle whose hooks block each other");
  for (;;) {
    attempt();
    let board = straightRopes(deal, rng);
    for (let round = 0; round < ROUNDS; round++) {
      const { dealt, board: onward } = tangledFrom(board, task, rng);
      if (dealt !== null) return dealt;
      drawRejected("hooked-ropes: a round of tangling that came to no board to deal");
      board = onward;
    }
  }
}
