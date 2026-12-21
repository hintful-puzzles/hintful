/**
 * A start for a board of hooked ropes (`hooked-ropes.ts`): straight ropes
 * laid at random at a random height order, tangled by random moves with
 * nothing coming off, and kept where no rope is free and the search
 * (`hooked-ropes-search.ts`) clears it in a line of the length asked for,
 * within its budget. A board the search cannot see through from the start
 * is one whose hint never helps.
 */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { Point } from "../contract/types.ts";
import { type RandomState, randomUpto } from "../random/index.ts";
import { clear, type HookedBoard, moveEnd, type Rope } from "./hooked-ropes.ts";
import { clearing, endMoves, ShapeMemo } from "./hooked-ropes-search.ts";

/** What a deal is asked for: the grid of sockets, how many ropes, the
 * random moves that tangle them, the length of line to keep, and the
 * positions the search may take. */
export interface HookedDeal {
  readonly w: number;
  readonly h: number;
  readonly ropes: number;
  readonly moves: number;
  readonly line: readonly [number, number];
  readonly budget: number;
}

/** Whether socket `s` lies on the segment from `p` to `q`, short of its
 * ends: a rope laid over a socket would cross another rope at its peg. */
function over(s: Point, p: Point, q: Point): boolean {
  const cross = (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x);
  if (Math.abs(cross) > 1e-9) return false;
  const t =
    ((s.x - p.x) * (q.x - p.x) + (s.y - p.y) * (q.y - p.y)) /
    ((q.x - p.x) ** 2 + (q.y - p.y) ** 2);
  return t > 1e-9 && t < 1 - 1e-9;
}

/** Straight ropes at random sockets, none over another's socket, at a
 * random height order. */
export function straightRopes(deal: HookedDeal, rng: RandomState): HookedBoard {
  const sockets = Array.from({ length: deal.w * deal.h }, (_, s) => ({
    x: s % deal.w,
    y: Math.floor(s / deal.w),
  }));
  const attempt = retryLimit("hooked-ropes: straight ropes over no peg");
  for (;;) {
    attempt();
    const order = sockets.map((_, s) => s);
    shuffle(order, rng);
    const ends = order.slice(0, 2 * deal.ropes);
    const ropes: Rope[] = Array.from({ length: deal.ropes }, (_, i) => ({
      ends: [ends[2 * i], ends[2 * i + 1]] as const,
      hooks: [],
    }));
    const pegged = ropes.some((r) =>
      ends.some((s) => over(sockets[s], sockets[r.ends[0]], sockets[r.ends[1]])),
    );
    if (pegged) {
      drawRejected("hooked-ropes: a straight rope over a peg");
      continue;
    }
    const rank = ropes.map((_, i) => i);
    shuffle(rank, rng);
    const above = ropes.map((_, a) => ropes.map((_, b) => rank[a] < rank[b]));
    return { sockets, ropes, above };
  }
}

/** A board dealt as `deal` asks. */
export function hookedStart(deal: HookedDeal, rng: RandomState): HookedBoard {
  const attempt = retryLimit("hooked-ropes: a tangle the search clears in its range");
  for (;;) {
    attempt();
    const memo = new ShapeMemo();
    let board = straightRopes(deal, rng);
    for (let i = 0; i < deal.moves; i++) {
      const moves = endMoves(board);
      const after = moveEnd(board, moves[randomUpto(rng, moves.length)], memo.taut);
      if (typeof after === "string") throw new Error(`hooked-ropes: ${after}`);
      board = after;
    }
    if (clear(board, memo.taut).ropes.some((r) => r === null)) {
      drawRejected("hooked-ropes: a rope free at the start");
      continue;
    }
    const out = clearing(board, deal.budget, memo);
    if (out.kind !== "found") {
      drawRejected("hooked-ropes: past the search");
      continue;
    }
    const n = out.line.length;
    if (n < deal.line[0] || n > deal.line[1]) {
      drawRejected("hooked-ropes: a line out of range");
      continue;
    }
    return board;
  }
}
