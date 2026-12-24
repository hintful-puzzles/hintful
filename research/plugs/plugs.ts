/**
 * The Plugs prototype's rules, deal and search, on Knots' rope board
 * (`src/engine/position/hooked-ropes/`), which it changes in nothing.
 *
 * No rope comes off. Each rope has two sockets of its own, either end in
 * either, and the board is done when every plug is in a socket of its rope and
 * no two ropes cross.
 */

import { BucketQueue } from "../../src/engine/board/bucket-queue.ts";
import { distance } from "../../src/engine/board/plane.ts";
import { shuffle } from "../../src/engine/board/shuffle.ts";
import { hooksIn } from "../../src/engine/position/hooked-ropes/blocked.ts";
import {
  crossed,
  type HookedBoard,
  type Rope,
} from "../../src/engine/position/hooked-ropes/board.ts";
import { socketGrid } from "../../src/engine/position/hooked-ropes/layers.ts";
import {
  type EndMove,
  endMoves,
  laidEnd,
  moveEnd,
  outlookAfter,
  tightened,
  windsPast,
} from "../../src/engine/position/hooked-ropes/moves.ts";
import {
  bunched,
  coveredHoles,
  crowded,
} from "../../src/engine/position/hooked-ropes/readable.ts";
import { positionKey } from "../../src/engine/position/hooked-ropes/search.ts";
import { type RandomState, randomUpto } from "../../src/engine/random/index.ts";

/** For each socket the rope it is for, or -1 for a plain hole. */
export type Homes = readonly number[];

/** How many plugs are not in a socket of their own rope. */
export const away = (board: HookedBoard, homes: Homes): number =>
  board.ropes.reduce(
    (n, r, a) => n + (r as Rope).ends.filter((s) => homes[s] !== a).length,
    0,
  );

export const done = (board: HookedBoard, homes: Homes): boolean =>
  board.crossings.length === 0 && away(board, homes) === 0;

const LEFT_WEIGHS = 2;
const COVERED_COSTS = 8;

interface Node {
  readonly from: Node | null;
  readonly move: EndMove | null;
  readonly made: number;
  board: HookedBoard | null;
}

/** Queues each position a move leads to from `now`, `node`'s board. */
function spread(
  queue: BucketQueue<Node>,
  node: Node,
  now: HookedBoard,
  homes: Homes,
): void {
  const covered = coveredHoles(now);
  const out = away(now, homes);
  for (const move of endMoves(now)) {
    const after = outlookAfter(now, move);
    if (typeof after === "string") continue;
    const was = (now.ropes[move.rope] as Rope).ends[move.end];
    const [left, comes] = [was, move.to].map((s) => +(homes[s] === move.rope));
    const guess = after.hooks + after.crossings + out + left - comes;
    const cost = covered[move.to] && !comes ? COVERED_COSTS : 0;
    const made = node.made + 1;
    queue.push(made + LEFT_WEIGHS * guess + cost, {
      from: node,
      move,
      made,
      board: null,
    });
  }
}

/** A short line that finishes the board, best first as Knots' `clearing` is,
 * with a plug away from home counted beside the hooks and crossings left. */
export function finishing(
  start: HookedBoard,
  homes: Homes,
  budget: number,
): EndMove[] | null {
  const queue = new BucketQueue<Node>();
  queue.push(0, { from: null, move: null, made: 0, board: start });
  const fewest = new Map<string, number>();
  let settled = 0;
  for (let node = queue.pop(); node !== null; node = queue.pop()) {
    if (node.move !== null && node.from !== null) {
      if (settled++ === budget) return null;
      const after = moveEnd(node.from.board as HookedBoard, node.move);
      if (typeof after === "string") continue;
      node.board = after;
    }
    const now = node.board as HookedBoard;
    if (done(now, homes)) {
      const line: EndMove[] = [];
      for (let n: Node = node; n.move !== null && n.from !== null; n = n.from)
        line.push(n.move);
      return line.reverse();
    }
    const key = positionKey(now);
    if ((fewest.get(key) ?? Infinity) <= node.made) continue;
    fewest.set(key, node.made);
    spread(queue, node, now, homes);
  }
  return null;
}

export interface Dealt {
  readonly w: number;
  readonly h: number;
  readonly board: HookedBoard;
  readonly homes: Homes;
  readonly line: readonly EndMove[];
}

const REACH = 3.7;

/** Straight ropes that cross nowhere, plain to read: the finished board. */
function finished(w: number, h: number, n: number, rng: RandomState): HookedBoard {
  const sockets = socketGrid(w, w * h);
  for (;;) {
    const left = sockets.map((_, s) => s);
    shuffle(left, rng);
    const ropes: Rope[] = [];
    while (ropes.length < n && left.length > 1) {
      const p = left.pop() as number;
      const at = left.findIndex((q) => {
        const d = distance(sockets[p], sockets[q]);
        // Neighbors make a rope too short to tangle.
        if (d < 1.9 || d > REACH) return false;
        const tried = [...ropes, { ends: [p, q] as const, bends: [] }];
        return (
          crossed(sockets, tried).length === 0 &&
          crowded({ sockets, ropes: tried, crossings: [] }) === null
        );
      });
      if (at < 0) continue;
      ropes.push({ ends: [p, left.splice(at, 1)[0]], bends: [] });
    }
    if (ropes.length === n) return { sockets, ropes, crossings: [] };
  }
}

/** A board tangled from its finish, kept move by move for its hooks and its
 * plugs away from home, that the search finishes in `least` moves or more. */
export function deal(w: number, h: number, n: number, rng: RandomState): Dealt {
  for (;;) {
    const goal = finished(w, h, n, rng);
    const homes = goal.sockets.map((_, s) =>
      goal.ropes.findIndex((r) => (r as Rope).ends.includes(s)),
    );
    const worth = (b: HookedBoard) => {
      const taken = b.ropes.flatMap((r, a) =>
        (r as Rope).ends.filter((s) => homes[s] >= 0 && homes[s] !== a),
      ).length;
      return (
        2 * Math.min(hooksIn(b).length, n) +
        0.7 * away(b, homes) +
        0.7 * taken -
        bunched(b) / 3
      );
    };
    let board = goal;
    let now = worth(board);
    let searched = 0;
    for (let step = 0; step < 6000 / n && searched < 4; step++) {
      const moves = endMoves(board).filter(({ rope, end, to }) => {
        const other = (board.ropes[rope] as Rope).ends[1 - end];
        return distance(board.sockets[to], board.sockets[other]) <= REACH;
      });
      const move = moves[randomUpto(rng, moves.length)];
      const laid = laidEnd(board, move);
      if (typeof laid === "string") continue;
      const after = tightened(laid, [move.rope]);
      if (windsPast(board, after, 2) || crowded(after) !== null) continue;
      const then = worth(after);
      if (randomUpto(rng, 1 << 20) >= Math.exp((then - now) / 0.8) * (1 << 20))
        continue;
      [board, now] = [after, then];
      if (hooksIn(board).length < n / 2 || away(board, homes) < 1.5 * n) continue;
      searched++;
      const line = finishing(board, homes, 150);
      // Past one move a plug: something has to make way.
      if (line !== null && line.length > away(board, homes))
        return { w, h, board, homes, line };
    }
  }
}
