/**
 * A start for a board of hooked ropes whose ends are to be brought home
 * (`RopeTask.homes`): the finished board, straight ropes that cross nowhere,
 * each between its two sockets, tangled a move at random at a time from there.
 *
 * About half of the ends that can move are away from home. With all of them
 * away the line is half as long again, most of it carrying one end after another
 * home, and what is a puzzle is which way each can go.
 */

import { distance } from "../../board/plane.ts";
import { shuffle } from "../../board/shuffle.ts";
import { drawRejected } from "../../contract/deal-census.ts";
import { need } from "../../contract/need.ts";
import { retryLimit } from "../../contract/retry-limit.ts";
import type { Point } from "../../contract/types.ts";
import { type RandomState, randomUpto } from "../../random/index.ts";
import { hooksIn } from "./blocked.ts";
import { crossed, type HookedBoard, type Rope } from "./board.ts";
import {
  type HookedDeal,
  likelyTaken,
  movesInReach,
  steppedBy,
  within,
} from "./deal.ts";
import { socketGrid } from "./layers.ts";
import type { EndMove } from "./moves.ts";
import { bunched, crowded } from "./readable.ts";
import { finishing } from "./search.ts";
import { awayFrom, type Homes, type RopeTask } from "./task.ts";

/** The nearest a rope's two sockets are: a rope between neighbors is too short
 * to tangle. */
const SHORTEST = 1.9;

/** Straight ropes that cross nowhere, plain to read, or `null` where the holes
 * left have no room for the last. */
function laidApart(
  sockets: readonly Point[],
  n: number,
  rng: RandomState,
): HookedBoard | null {
  const left = sockets.map((_, s) => s);
  shuffle(left, rng);
  let board: HookedBoard = { sockets, ropes: [], crossings: [] };
  while (board.ropes.length < n) {
    const p = left.pop();
    if (p === undefined) return null;
    const joined = (q: number): HookedBoard => {
      const rope: Rope = { ends: [p, q], bends: [] };
      return { ...board, ropes: [...board.ropes, rope] };
    };
    const at = left.findIndex(
      (q) =>
        distance(sockets[p], sockets[q]) >= SHORTEST &&
        within(sockets[p], sockets[q]) &&
        crossed(sockets, joined(q).ropes).length === 0 &&
        crowded(joined(q)) === null,
    );
    if (at >= 0) board = joined(left.splice(at, 1)[0]);
  }
  return board;
}

/** What a tangling is steered to: ropes hooked, as many ends away from home as
 * are asked for, an end in a socket of another rope, which has to make way, and
 * no three ropes that crowd one spot. */
const WORTH = { hook: 2, off: -1.2, taken: 0.5, bunched: -1 / 3 };

function worth(board: HookedBoard, homes: Homes, away: number): number {
  const taken = board.ropes.flatMap((r, a) =>
    (r?.ends ?? []).filter((s) => homes[s] >= 0 && homes[s] !== a),
  ).length;
  return (
    WORTH.hook * Math.min(hooksIn(board).length, board.ropes.length) +
    WORTH.off * Math.abs(awayFrom(board, homes) - away) +
    WORTH.taken * taken +
    WORTH.bunched * bunched(board)
  );
}

/** The search's budget to finish a board of the tangling, a fraction of a
 * hint's. */
const BUDGET = 150;

/** How many steps a finished board is tangled for, by its ropes, and how many of
 * the boards it comes to the search is given. */
const stepsFor = (ropes: number): number => Math.ceil(6000 / ropes);
const SEARCHED = 4;

/** Whether the search finishes `board` in more moves than it has ends to bring
 * home, so that something has to make way. */
function makesWay(board: HookedBoard, task: RopeTask, homes: Homes): boolean {
  const out = finishing(board, BUDGET, task);
  if (out.kind === "found" && out.line.length > awayFrom(board, homes)) return true;
  drawRejected(
    out.kind === "found"
      ? "hooked-ropes: ends that all go straight home"
      : "hooked-ropes: past the search",
  );
  return false;
}

/** `goal` tangled until it is a board to deal, or `null`. */
function tangledFrom(
  goal: HookedBoard,
  task: RopeTask,
  homes: Homes,
  rng: RandomState,
): HookedBoard | null {
  const n = goal.ropes.length;
  const movable = 2 * n - task.fixed.filter((end) => end !== null).length;
  const away = Math.max(2, Math.round(movable / 2));
  const goesHome = (board: HookedBoard) => (m: EndMove) =>
    homes[m.to] === m.rope &&
    homes[need(board.ropes[m.rope], "a rope with an end to move").ends[m.end]] !==
      m.rope;
  let board = goal;
  let now = worth(board, homes, away);
  let searched = 0;
  for (let step = 0; step < stepsFor(n) && searched < SEARCHED; step++) {
    const moves = movesInReach(board, task);
    // Few moves at random bring an end home, so with too many away one in two
    // steps is drawn from those that do.
    const homing =
      awayFrom(board, homes) > away && randomUpto(rng, 2) === 0
        ? moves.filter(goesHome(board))
        : [];
    const after = steppedBy(board, homing.length > 0 ? homing : moves, rng);
    if (after === null) continue;
    const then = worth(after, homes, away);
    if (!likelyTaken(then - now, rng)) continue;
    [board, now] = [after, then];
    if (hooksIn(board).length < n / 2) continue;
    if (Math.abs(awayFrom(board, homes) - away) > 1) continue;
    searched++;
    if (makesWay(board, task, homes)) return board;
  }
  return null;
}

/** A board dealt as `deal` asks, its ropes' ends to be brought home, the ends
 * `fixed` says in a socket of their own from the start. */
export function pluggedStart(
  deal: HookedDeal,
  fixed: RopeTask["fixed"],
  rng: RandomState,
): { readonly board: HookedBoard; readonly task: RopeTask } {
  const sockets = socketGrid(deal.w, deal.w * deal.h);
  const attempt = retryLimit("hooked-ropes: ropes tangled away from their sockets");
  for (;;) {
    attempt();
    const goal = laidApart(sockets, deal.ropes, rng);
    if (goal === null) {
      drawRejected("hooked-ropes: no room for ropes that cross nowhere");
      continue;
    }
    const homes = sockets.map((_, s) =>
      goal.ropes.findIndex((r) => r?.ends.includes(s)),
    );
    const task: RopeTask = { homes, fixed };
    const board = tangledFrom(goal, task, homes, rng);
    if (board !== null) return { board, task };
    drawRejected("hooked-ropes: a tangling away from home that came to no board");
  }
}
