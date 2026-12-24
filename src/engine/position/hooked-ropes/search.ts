/**
 * The search over boards of hooked ropes (`board.ts`): a short line
 * of moves that takes every rope out, best first ({@link clearing}),
 * budgeted in positions.
 */

import { BucketQueue } from "../../board/bucket-queue.ts";
import type { SearchOutcome } from "../../hint/search-outcome.ts";
import { freeRopes, type HookedBoard } from "./board.ts";
import { type EndMove, endMoves, moveEnd, outlookAfter, takenOut } from "./moves.ts";
import { coveredHoles } from "./readable.ts";

/** A free rope taken out. */
export interface TakeOut {
  readonly takeOut: number;
}

/** A move on a board of hooked ropes: an end to a socket, or a free rope
 * taken out. */
export type RopeMove = EndMove | TakeOut;

export const isTakeOut = (m: RopeMove): m is TakeOut => "takeOut" in m;

/** The position `board` stands for: its ropes' ends, and along each the ropes
 * it crosses, over or under. Where a bend rests is no part of it. */
export function positionKey(board: HookedBoard): string {
  const met = board.ropes.map((): { at: number; other: string }[] => []);
  // In order along a rope by segment, and within one as the other rope's
  // are, which tells the same ropes laid the same way alike.
  for (const { a, i, b, j, over } of board.crossings) {
    met[a].push({ at: i, other: `${b}${over ? "o" : "u"}` });
    met[b].push({ at: j, other: `${a}${over ? "u" : "o"}` });
  }
  return board.ropes
    .map((r, a) => {
      if (r === null) return "-";
      const along = met[a].sort((p, q) => p.at - q.at || (p.other < q.other ? -1 : 1));
      return `${r.ends}:${along.map((m) => `${m.at}${m.other}`).join("")}`;
    })
    .join("|");
}

/** `board` after `move`. */
export function played(board: HookedBoard, move: RopeMove): HookedBoard {
  if (isTakeOut(move)) return takenOut(board, move.takeOut);
  const after = moveEnd(board, move);
  if (typeof after === "string")
    throw new Error(`hooked-ropes: a move refused: ${after}`);
  return after;
}

export const cleared = (board: HookedBoard): boolean =>
  board.ropes.every((r) => r === null);

/** What a search spent: the moves it brought to rest, and the moves it laid
 * to rank them. */
export interface SearchWork {
  settled: number;
  children: number;
}

/** A position the search reached: the move to it from the one before, the
 * moves made to it, and its board once it is taken. */
interface Node {
  readonly from: Node | null;
  readonly move: RopeMove | null;
  readonly made: number;
  board: HookedBoard | null;
}

/** `node`'s board: `start`, or the board before it with its move made, or
 * `null` where the move is refused ({@link moveEnd}). */
function settled({ from, move }: Node, start: HookedBoard): HookedBoard | null {
  if (from === null || move === null) return start;
  const before = from.board as HookedBoard;
  if (isTakeOut(move)) return takenOut(before, move.takeOut);
  const after = moveEnd(before, move);
  return typeof after === "string" ? null : after;
}

/** The moves from the start to `node`, then `after`. */
function lineTo(node: Node, after: readonly RopeMove[] = []): SearchOutcome<RopeMove> {
  const line: RopeMove[] = [];
  for (let n: Node = node; n.move !== null && n.from !== null; n = n.from)
    line.push(n.move);
  return { kind: "found", line: [...line.reverse(), ...after] };
}

/** How many ropes `board` still holds. */
const ropesOn = (board: HookedBoard): number =>
  board.ropes.filter((r) => r !== null).length;

/** How much more a hook, a crossing or a rope left weighs than a move made. A
 * tangle comes undone a crossing at a time, so the search heads for boards
 * with fewer; weighed alike, it tries every way to a board before it goes on
 * from it, and gives up on one played far from its deal. */
const LEFT_WEIGHS = 2;

/** How many moves more a line may take to keep an end out of a hole a rope
 * covers some of (`coveredHoles`): a player shown such a hole cannot see
 * whether the end would tangle there. Of the moves hinted from 32 boards at
 * each of four sizes, 41% went to one with no such cost, and 2% do. */
const COVERED_COSTS = 8;

const childOf = (from: Node, move: RopeMove): Node => ({
  from,
  move,
  made: from.made + 1,
  board: null,
});

/** Queues each position a move of an end leads to from `now`, `node`'s
 * board, or gives the line to one whose ropes all come out. */
function spread(
  queue: BucketQueue<Node>,
  node: Node,
  now: HookedBoard,
  work: SearchWork,
): SearchOutcome<RopeMove> | null {
  const ropes = ropesOn(now);
  const covered = coveredHoles(now);
  // A clear hole first, as the first move that ends the tangle is taken.
  const moves = endMoves(now).sort((p, q) => +covered[p.to] - +covered[q.to]);
  for (const move of moves) {
    work.children++;
    const child = childOf(node, move);
    const after = outlookAfter(now, move);
    if (typeof after === "string") throw new Error(`hooked-ropes: a move ${after}`);
    const { hooks, crossings, stuck, comesOut } = after;
    // Straight ropes that then all come out are told at once.
    if (comesOut !== null)
      return lineTo(
        child,
        comesOut.map((a) => ({ takeOut: a })),
      );
    const left = hooks + crossings + stuck + ropes;
    queue.push(
      child.made + LEFT_WEIGHS * left + (covered[move.to] ? COVERED_COSTS : 0),
      child,
    );
  }
  return null;
}

/**
 * A short line of moves that clears `board`: best first, each position taken
 * in order of the moves made to it and what is left to undo there: the pairs
 * of ropes hooked, the places ropes cross, the ropes that would stay however
 * the free ones are taken out, and the ropes to take out. The crossings are
 * what tells a tangle that is coming undone from one that is not: most moves
 * let go of no hook. Where a rope is free, the one move tried is taking out
 * the first free one: a free rope is held by nothing and can only hold
 * others, so taking it out costs no way on. An end goes to a hole a rope covers
 * only where the clear ones lead to a much longer line.
 *
 * Or a proof that no line clears it (every position reached, none clear), or
 * out of reach once `budget` moves are brought to rest, those refused and
 * those that lead where another did included, as each costs as much.
 *
 * A child is queued by its ropes as laid, with what nothing holds pulled
 * straight, and what is held brought to rest only when it is taken: most
 * children never are, and that is nearly all of a move's cost.
 */
export function clearing(
  board: HookedBoard,
  budget: number,
  work: SearchWork = { settled: 0, children: 0 },
): SearchOutcome<RopeMove> {
  const queue = new BucketQueue<Node>();
  queue.push(0, { from: null, move: null, made: 0, board: null });
  /** The fewest moves made to each position taken. */
  const fewest = new Map<string, number>();
  for (let node = queue.pop(); node !== null; node = queue.pop()) {
    if (node.move !== null && work.settled++ === budget)
      return { kind: "out-of-reach" };
    const now = settled(node, board);
    if (now === null) continue;
    if (cleared(now)) return lineTo(node);
    const key = positionKey(now);
    if ((fewest.get(key) ?? Infinity) <= node.made) continue;
    fewest.set(key, node.made);
    node.board = now;
    const [free] = freeRopes(now);
    if (free === undefined) {
      const line = spread(queue, node, now, work);
      if (line !== null) return line;
    } else queue.push(0, childOf(node, { takeOut: free }));
  }
  return { kind: "lost" };
}
