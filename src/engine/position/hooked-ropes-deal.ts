/**
 * A start for a board of hooked ropes (`hooked-ropes.ts`): straight ropes
 * laid at random at a random height order, tangled a move at a time, each the
 * most tangling of a few at random that leave the board plain to read
 * (`crowded` in `hooked-ropes-strands.ts`), up to the first where no rope is
 * free and the search (`hooked-ropes-search.ts`) finds a line with as many
 * moves of an end as asked for, within its budget. A board the search cannot
 * see through from the start is one whose hint never helps.
 */

import { shuffle } from "../board/shuffle.ts";
import { drawRejected } from "../contract/deal-census.ts";
import { retryLimit } from "../contract/retry-limit.ts";
import type { RandomState } from "../random/index.ts";
import {
  crossed,
  freeRopes,
  type HookedBoard,
  hookedOn,
  moveEnd,
  type Rope,
  windsPast,
} from "./hooked-ropes.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { clearing, endMoves, isTakeOut } from "./hooked-ropes-search.ts";
import { bunched, crowded } from "./hooked-ropes-strands.ts";

/** What a deal is asked for: the grid of sockets, how many ropes, the
 * most moves that tangle them, the length of line to keep, and the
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
      bends: [],
    }));
    const rank = ropes.map((_, i) => i);
    shuffle(rank, rng);
    const crossings = crossed(sockets, ropes).map((c) => ({
      ...c,
      over: rank[c.a] < rank[c.b],
    }));
    const board = { sockets, ropes, crossings };
    const why = crowded(board);
    if (why !== null) {
      drawRejected(`hooked-ropes: straight ropes, ${why}`);
      continue;
    }
    return board;
  }
}

/** How many times two ropes of a deal cross at most: hooked once. A pair wound
 * twice is unwound by the same move made twice, which the owner's playtest
 * found tedious. */
export const DEALT_CROSSINGS = 2;

/** How many boards a step of the tangling picks from, and how many moves it
 * tries for them. Few, so that the tangles vary: of many, the pick would be
 * the same kind of board each time. */
const PICKED_FROM = 4;
const TRIED = 60;

/** How tangled `board` is, to pick by: the pairs hooked, less the ropes free
 * and those that crowd one spot. */
const tangled = (board: HookedBoard): number =>
  hookedOn(board).reduce((n, on) => n + on.size / 2, 0) -
  2 * freeRopes(board).length -
  bunched(board) / 2;

/** `board` a step more tangled: of a few moves at random that leave it plain
 * to read and wind no pair past {@link DEALT_CROSSINGS}, the one that tangles
 * most; or as it is, where none does. Moves taken as they come seldom leave
 * every rope held. */
function tangledMore(board: HookedBoard, rng: RandomState): HookedBoard {
  const moves = endMoves(board);
  shuffle(moves, rng);
  let best: HookedBoard | null = null;
  let most = -Infinity;
  let found = 0;
  for (const move of moves.slice(0, TRIED)) {
    const after = moveEnd(board, move);
    if (typeof after === "string" || windsPast(board, after, DEALT_CROSSINGS)) continue;
    if (crowded(after) !== null) continue;
    const worth = tangled(after);
    if (worth > most) [best, most] = [after, worth];
    if (++found === PICKED_FROM) break;
  }
  return best ?? board;
}

/** What to do with a board the tangling comes to: deal it, tangle it more,
 * or start over, as it is past what the search sees through. */
type Verdict = "deal" | "more" | "over";

/** The verdict on `board`: dealt with no rope free, and cleared by the search
 * within `deal`'s budget in a line as long as it asks; or, of ropes so few
 * that such a board is rare, in as many moves as leave one rope out. */
function verdictOn(board: HookedBoard, deal: HookedDeal): Verdict {
  if (freeRopes(board).length > 0) return "more";
  const out = clearing(board, deal.budget);
  if (out.kind !== "found") return "over";
  // The ropes' taking out is no part of the tangle's length.
  const n = out.line.filter((m) => !isTakeOut(m)).length;
  if (n > deal.line[1]) return "over";
  return n >= Math.min(deal.line[0], deal.ropes - 1) ? "deal" : "more";
}

/** A board dealt as `deal` asks: the first one to deal that its tangling
 * comes to. */
export function hookedStart(deal: HookedDeal, rng: RandomState): HookedBoard {
  const attempt = retryLimit("hooked-ropes: a tangle the search clears in its range");
  for (;;) {
    attempt();
    let board = straightRopes(deal, rng);
    let verdict: Verdict = "more";
    for (let i = 0; i < deal.moves && verdict === "more"; i++) {
      board = tangledMore(board, rng);
      verdict = verdictOn(board, deal);
    }
    if (verdict === "deal") return board;
    drawRejected(
      verdict === "over"
        ? "hooked-ropes: past the search"
        : "hooked-ropes: a tangling that came to no board to deal",
    );
  }
}
