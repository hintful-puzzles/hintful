/**
 * A start for a board of hooked ropes (`hooked-ropes.ts`): straight ropes
 * laid at random at a random height order, tangled by random moves with
 * no rope taken out, each leaving the board plain to read (`crowded` in
 * `hooked-ropes-twist.ts`), up to the first where no rope is free and the
 * search (`hooked-ropes-search.ts`) finds a line with as many moves of an end
 * as asked for, within its budget. A board the search cannot see through
 * from the start is one whose hint never helps.
 */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { RandomState } from "../random/index.ts";
import {
  freeRopes,
  type HookedBoard,
  moveEnd,
  type Rope,
  tauten,
  windsPast,
} from "./hooked-ropes.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { clearing, endMoves, isTakeOut, ShapeMemo } from "./hooked-ropes-search.ts";
import { crowded } from "./hooked-ropes-twist.ts";

/** What a deal is asked for: the grid of sockets, how many ropes, the
 * most random moves that tangle them, the length of line to keep, and the
 * positions the search may take. */
export interface HookedDeal {
  readonly w: number;
  readonly h: number;
  readonly ropes: number;
  readonly moves: number;
  readonly line: readonly [number, number];
  readonly budget: number;
}

/** The start a description deals: the board's pegs in layer `ropes` and
 * its tangle in `tangle` (`hooked-ropes-layers.ts`), as many ropes as the
 * pegs' most value halved, and the rest of a {@link HookedDeal}. */
export interface Ropes {
  readonly ropes: string;
  readonly tangle: string;
  readonly moves: number;
  readonly line: readonly [number, number];
  readonly budget: number;
}

/** Straight ropes at random sockets, plain to read (`crowded`), at a random
 * height order. */
export function straightRopes(deal: HookedDeal, rng: RandomState): HookedBoard {
  const sockets = socketGrid(deal.w, deal.w * deal.h);
  const attempt = retryLimit("hooked-ropes: straight ropes plain to read");
  for (;;) {
    attempt();
    const order = sockets.map((_, s) => s);
    shuffle(order, rng);
    const ends = order.slice(0, 2 * deal.ropes);
    const ropes: Rope[] = Array.from({ length: deal.ropes }, (_, i) => ({
      ends: [ends[2 * i], ends[2 * i + 1]] as const,
      hooks: [],
    }));
    const rank = ropes.map((_, i) => i);
    shuffle(rank, rng);
    const above = ropes.map((_, a) => ropes.map((_, b) => rank[a] < rank[b]));
    const board = { sockets, ropes, above };
    const why = crowded(board, tauten(board));
    if (why !== null) {
      drawRejected(`hooked-ropes: straight ropes, ${why}`);
      continue;
    }
    return board;
  }
}

/** How many times a deal winds two ropes round each other: once. A pair
 * wound twice is drawn as a coil of four or five crossings, and unwinding it
 * is the same move made twice, which the owner's playtest found tedious. */
export const DEALT_TURNS = 1;

/** `board` after a move at random among those that leave it plain to read
 * and wind no pair past {@link DEALT_TURNS}; or as it is, where none does.
 * Every step keeps to such boards, since of tangles made freely next to none
 * is one. */
function randomMove(
  board: HookedBoard,
  memo: ShapeMemo,
  rng: RandomState,
): HookedBoard {
  const moves = endMoves(board);
  shuffle(moves, rng);
  for (const move of moves) {
    const after = moveEnd(board, move, memo.taut);
    if (typeof after === "string" || windsPast(board, after, DEALT_TURNS)) continue;
    if (crowded(after, memo.taut(after)) === null) return after;
  }
  return board;
}

/** Whether `board` is one to deal: no rope free, and cleared by the search
 * within `deal`'s budget in a line as long as it asks. */
function dealable(board: HookedBoard, deal: HookedDeal, memo: ShapeMemo): boolean {
  if (freeRopes(board, memo.taut).length > 0) return false;
  const out = clearing(board, deal.budget, memo);
  if (out.kind !== "found") {
    drawRejected("hooked-ropes: past the search");
    return false;
  }
  // The ropes' taking out is no part of the tangle's length.
  const n = out.line.filter((m) => !isTakeOut(m)).length;
  if (n >= deal.line[0] && n <= deal.line[1]) return true;
  drawRejected("hooked-ropes: a line out of range");
  return false;
}

/** A board dealt as `deal` asks: the first one to deal that its random moves
 * come to. */
export function hookedStart(deal: HookedDeal, rng: RandomState): HookedBoard {
  const attempt = retryLimit("hooked-ropes: a tangle the search clears in its range");
  for (;;) {
    attempt();
    const memo = new ShapeMemo();
    let board = straightRopes(deal, rng);
    for (let i = 0; i < deal.moves; i++) {
      board = randomMove(board, memo, rng);
      if (dealable(board, deal, memo)) return board;
    }
    drawRejected("hooked-ropes: random moves that came to no board to deal");
  }
}
