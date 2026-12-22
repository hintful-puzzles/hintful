/**
 * A start for a board of hooked ropes (`hooked-ropes.ts`): straight ropes,
 * most of them short, laid at random at a random height order, then tangled a
 * move at a time, each the most tangling of a few at random that leave the
 * board plain to read (`crowded` in `hooked-ropes-strands.ts`), up to the first
 * board the search (`hooked-ropes-search.ts`) clears in as many moves of an end
 * as its ropes ask for ({@link leastLine}). A board the search cannot see
 * through from the start is one whose hint never helps.
 */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { Point } from "../contract/types.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import {
  crossed,
  type EndMove,
  freeRopes,
  type HookedBoard,
  hookedOn,
  laidEnd,
  outlook,
  type Rope,
  tightened,
  windsPast,
} from "./hooked-ropes.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { clearing, endMoves, isTakeOut } from "./hooked-ropes-search.ts";
import { bunched, crowded } from "./hooked-ropes-strands.ts";

/** What a deal is asked for: the grid of sockets, and how many ropes. */
export interface HookedDeal {
  readonly w: number;
  readonly h: number;
  readonly ropes: number;
}

/** The start a description deals: the board's pegs in layer `ropes` and
 * its tangle in `tangle` (`hooked-ropes-layers.ts`), as many ropes as the
 * pegs' most value halved. */
export interface Ropes {
  readonly ropes: string;
  readonly tangle: string;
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

/** How far apart a rope's ends lie in a deal, in holes, but for a rope or a
 * move in so many: ropes that all run across the board tangle in its middle. */
const REACH = 3.7;
const LONG_ROPES = 5;
const LONG_MOVES = 12;

const within = (p: Point, q: Point): boolean =>
  Math.hypot(p.x - q.x, p.y - q.y) <= REACH;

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
    const p = left.pop() as number;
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

/** How many moves a step of the tangling lays, how many of those that hook
 * most it brings to rest, and how many boards plain to read it picks from.
 * Few, so that the tangles vary: of many, the pick would be the same kind of
 * board each time. */
const LAID = 80;
const RESTED = 16;
const PICKED_FROM = 3;

const hooksOn = (board: HookedBoard): number =>
  hookedOn(board).reduce((n, on) => n + on.size, 0) / 2;

/** How tangled `board` is, to pick by: the pairs hooked, less the ropes free
 * and those that crowd one spot. */
const tangled = (board: HookedBoard): number =>
  2 * hooksOn(board) - freeRopes(board).length - bunched(board) / 2;

/** `board` a step more tangled: of a few moves at random that leave it plain
 * to read and wind no pair past {@link DEALT_CROSSINGS}, the one that tangles
 * most; or as it is, where none does. */
function tangledMore(board: HookedBoard, rng: RandomState): HookedBoard {
  const inReach = ({ rope, end, to }: EndMove): boolean => {
    const other = (board.ropes[rope] as Rope).ends[1 - end];
    return (
      randomUpto(rng, LONG_MOVES) === 0 ||
      within(board.sockets[to], board.sockets[other])
    );
  };
  const moves = endMoves(board).filter(inReach);
  shuffle(moves, rng);
  // Bringing ropes to rest is nearly all of a move's cost, so only the moves
  // that hook most as laid are.
  const laid = moves
    .slice(0, LAID)
    .map((move) => {
      const after = laidEnd(board, move) as HookedBoard;
      return { move, after, hooks: outlook(after).hooks };
    })
    .sort((p, q) => q.hooks - p.hooks)
    .slice(0, RESTED);
  const found: HookedBoard[] = [];
  for (const { move, after } of laid) {
    const at = tightened(after, [move.rope]);
    if (windsPast(board, at, DEALT_CROSSINGS) || crowded(at) !== null) continue;
    if (found.push(at) === PICKED_FROM) break;
  }
  return found.reduce(
    (best, at) => (tangled(at) > tangled(best) ? at : best),
    found[0] ?? board,
  );
}

/** How many positions the search takes at a time to clear a board of the
 * tangling, and how many times it goes on (`clearing`). */
const BUDGET = 25;
const LEGS = 4;

/** Whether `board` is one to deal: few ropes free, and cleared by the search
 * in as many moves as its ropes ask for. */
function dealable(board: HookedBoard): boolean {
  const ropes = board.ropes.length;
  if (freeRopes(board).length > mostFree(ropes)) return false;
  const out = clearing(board, BUDGET, LEGS);
  if (out.kind !== "found") {
    drawRejected("hooked-ropes: past the search");
    return false;
  }
  // The ropes' taking out is no part of the tangle's length.
  return out.line.filter((m) => !isTakeOut(m)).length >= leastLine(ropes);
}

/** How many steps in a row may tangle a board no more before it is given up.
 * A small one is soon laid anew; a large one is slow to come to its tangle and
 * worth more of them. */
const patience = (ropes: number): number => (ropes <= 6 ? 4 : 2 * ropes);

/** A board dealt as `deal` asks: the first one to deal that its tangling
 * comes to. */
export function hookedStart(deal: HookedDeal, rng: RandomState): HookedBoard {
  const attempt = retryLimit("hooked-ropes: a tangle the search clears in its range");
  for (;;) {
    attempt();
    let board = straightRopes(deal, rng);
    let most = tangled(board);
    // A line is seldom longer than the hooks it lets go, and the search is
    // nearly all of a large deal's cost: only a board with enough of them is
    // searched, and after it only one with more.
    let searched = leastLine(deal.ropes) - 2;
    for (let idle = 0; idle < patience(deal.ropes); idle++) {
      board = tangledMore(board, rng);
      const [now, hooks] = [tangled(board), hooksOn(board)];
      if (hooks > searched) {
        if (dealable(board)) return board;
        if (freeRopes(board).length <= mostFree(deal.ropes)) searched = hooks;
      }
      if (now > most) [most, idle] = [now, -1];
    }
    drawRejected("hooked-ropes: a tangling that came to no board to deal");
  }
}
