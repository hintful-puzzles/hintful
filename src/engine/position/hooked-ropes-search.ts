/**
 * The search over boards of hooked ropes (`hooked-ropes.ts`): a short line
 * of moves that takes every rope out, best first ({@link clearing}),
 * budgeted in positions.
 */

import type { SearchOutcome } from "../hint/search-outcome.ts";
import {
  type EndMove,
  freeRopes,
  type HookedBoard,
  laidEnd,
  moveEnd,
  outlook,
  takenOut,
} from "./hooked-ropes.ts";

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

/** Every move from `board`: each end of each rope on it to each empty
 * socket, in that order. */
export function endMoves(board: HookedBoard): EndMove[] {
  const taken = board.sockets.map(() => false);
  for (const r of board.ropes) if (r !== null) for (const s of r.ends) taken[s] = true;
  const out: EndMove[] = [];
  board.ropes.forEach((r, rope) => {
    if (r === null) return;
    for (const end of [0, 1] as const)
      taken.forEach((t, to) => {
        if (!t) out.push({ rope, end, to });
      });
  });
  return out;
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

/** What a search spent: the positions it took from its queue, and the
 * children it laid. */
export interface SearchWork {
  expanded: number;
  children: number;
}

/** Items by a small whole-number priority, lowest first and first in
 * first out among equals: a queue for each priority beats a heap. One may
 * be pushed below the priority being read, as a child is by a move that lets
 * go of two hooks. */
class Buckets<T> {
  private readonly queues: T[][] = [];
  private readonly read: number[] = [];

  push(at: number, item: T): void {
    if (this.queues[at] === undefined) {
      this.queues[at] = [];
      this.read[at] = 0;
    }
    this.queues[at].push(item);
  }

  next(): T | null {
    for (let at = 0; at < this.queues.length; at++) {
      const queue = this.queues[at];
      if (queue !== undefined && this.read[at] < queue.length)
        return queue[this.read[at]++];
    }
    return null;
  }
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
 * `null` where the move winds a pair past the most turns. */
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

/** How a hook left weighs in the guess of the moves to come: past one, the
 * search heads for boards with fewer sooner than it weighs every way there,
 * which finds a line in a fifth of the positions, seldom a longer one. */
const HOOK_WEIGHS = 2;

/** What a search came to: a clearing line; or a proof that there is none; or,
 * its budget spent, the position it reached with least left to do. */
type Reached =
  SearchOutcome<RopeMove> | { readonly kind: "spent"; readonly node: Node };

/** The queue of {@link reaching}: positions by the moves made to each and
 * those it guesses are to come, and the least it guessed of one taken. */
class Frontier {
  private readonly queue = new Buckets<Node>();
  private readonly lefts = new Map<Node, number>();
  private readonly fewest = new Map<string, number>();
  private least = Infinity;
  /** The position taken with least left to do, `null` before a move. */
  nearest: Node | null = null;

  add(node: Node, hooks: number, ropes: number): void {
    const left = HOOK_WEIGHS * hooks + ropes;
    this.lefts.set(node, left);
    this.queue.push(node.made + left, node);
  }

  next = (): Node | null => this.queue.next();

  /** Notes that `node` is taken, its board `now`; `false` where the position
   * was, in no more moves. */
  took(node: Node, now: HookedBoard): boolean {
    const key = positionKey(now);
    const had = this.fewest.get(key);
    if (had !== undefined && had <= node.made) return false;
    this.fewest.set(key, node.made);
    node.board = now;
    const left = this.lefts.get(node) ?? Infinity;
    if (node.move !== null && left < this.least) {
      this.nearest = node;
      this.least = left;
    }
    return true;
  }
}

const childOf = (from: Node, move: RopeMove): Node => ({
  from,
  move,
  made: from.made + 1,
  board: null,
});

/** Queues each position a move of an end leads to from `now`, `node`'s
 * board, or gives the line to one whose ropes all come out. */
function spread(
  frontier: Frontier,
  node: Node,
  now: HookedBoard,
  work: SearchWork,
): SearchOutcome<RopeMove> | null {
  const ropes = ropesOn(now);
  for (const move of endMoves(now)) {
    work.children++;
    const child = childOf(node, move);
    const laid = laidEnd(now, move);
    if (typeof laid === "string") throw new Error(`hooked-ropes: a move ${laid}`);
    const { hooks, stuck, comesOut } = outlook(laid);
    // Straight ropes that then all come out are told at once; where they lie
    // round in a ring, one more move is to come at least.
    if (comesOut !== null)
      return lineTo(
        child,
        comesOut.map((a) => ({ takeOut: a })),
      );
    frontier.add(child, Math.max(1, hooks), ropes + stuck);
  }
  return null;
}

/**
 * A short line of moves that clears `board`: best first, each position taken
 * in order of the moves made to it and those still to come as it guesses
 * them, by the pairs of ropes hooked, the ropes that would stay however the
 * free ones are taken out, and one for each rope to take it out;
 * among equals, in the order reached. Where a rope is free, the one move
 * tried is taking out the first free one: a free rope is held by nothing and
 * can only hold others, so taking it out costs no way on. The guess is no
 * bound: one move can let go of several ropes. Or a proof that none does
 * (every position reached, none clear), or what it came nearest by once
 * `budget` positions are taken from the queue.
 *
 * A child is queued by its ropes as laid, with what nothing holds pulled
 * straight, and what is held brought to rest only when it is taken: most
 * children never are, and that is nearly all of a move's cost.
 */
function reaching(board: HookedBoard, budget: number, work: SearchWork): Reached {
  const frontier = new Frontier();
  frontier.add({ from: null, move: null, made: 0, board: null }, 0, 0);
  for (let node = frontier.next(); node !== null; node = frontier.next()) {
    const now = settled(node, board);
    if (now === null) continue;
    if (cleared(now)) return lineTo(node);
    if (!frontier.took(node, now)) continue;
    if (++work.expanded > budget) {
      const { nearest } = frontier;
      return nearest === null
        ? { kind: "out-of-reach" }
        : { kind: "spent", node: nearest };
    }
    const [free] = freeRopes(now);
    if (free === undefined) {
      const line = spread(frontier, node, now, work);
      if (line !== null) return line;
    } else {
      work.children++;
      frontier.add(childOf(node, { takeOut: free }), 0, ropesOn(now) - 1);
    }
  }
  return { kind: "lost" };
}

/** A line that clears `board` as {@link reaching} finds one, `budget`
 * positions at a time: each time they are spent, the search goes on from the
 * position it came nearest by, `legs` times at most in all. A board played
 * far from its deal is cleared so in a longer line, where one search would
 * give up. */
export function clearing(
  board: HookedBoard,
  budget: number,
  legs = 1,
  work: SearchWork = { expanded: 0, children: 0 },
): SearchOutcome<RopeMove> {
  const line: RopeMove[] = [];
  let at = board;
  for (let leg = 0; leg < legs; leg++) {
    work.expanded = 0;
    const out = reaching(at, budget, work);
    if (out.kind === "found") return { kind: "found", line: [...line, ...out.line] };
    // From a later start, no line is no proof of none.
    if (out.kind !== "spent") return leg === 0 ? out : { kind: "out-of-reach" };
    const onward = lineTo(out.node);
    if (onward.kind === "found") line.push(...onward.line);
    at = out.node.board as HookedBoard;
  }
  return { kind: "out-of-reach" };
}
