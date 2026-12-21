/**
 * The search over boards of hooked ropes (`hooked-ropes.ts`): a short line
 * of moves that takes every rope off, best first ({@link clearing}),
 * budgeted in positions.
 *
 * Nearly all of a move's cost is the taut drawing, so the search keeps each
 * board's shapes in a memo keyed on its ropes alone (the height order bends
 * none), and a child solves only its own. Two boards are one position where
 * they differ only in a height order that no crossing shows: the order of a
 * pair that does not cross, or one held by a contact, is read by no rule
 * before it is set again (design.md § "The rope model").
 */

import type { SearchOutcome } from "../hint/search-outcome.ts";
import {
  clear,
  contactsAfter,
  crossings,
  type EndMove,
  type HookedBoard,
  laidEnd,
  moveEnd,
  type Shapes,
  swept,
  type Taut,
  tauten,
} from "./hooked-ropes.ts";

/** A board's ropes, written so that two boards with the same ropes, ends and
 * contacts write the same; contacts are numbered as `moveEnd` leaves them, in
 * order of first appearance. */
function ropesKey(board: HookedBoard): string {
  return board.ropes
    .map((r) =>
      r === null
        ? "-"
        : `${r.ends[0]},${r.ends[1]}${r.hooks.map((h) => `:${h.id}.${h.rope}${h.overLeg}`).join("")}`,
    )
    .join("|");
}

/** What the memo keeps of a board's ropes: their shapes, and the pairs
 * `[p, q]`, `p < q`, with no contact, whose shapes cross. */
interface Drawn {
  readonly shapes: Shapes;
  readonly crossing: readonly (readonly [number, number])[];
}

/** The shapes of the boards a search meets, solved once each, and how many
 * it solved. */
export class ShapeMemo {
  private readonly drawn = new Map<string, Drawn>();
  /** How many boards' shapes were solved, the work the memo saves. */
  solved = 0;

  of(board: HookedBoard): Drawn {
    const key = ropesKey(board);
    const known = this.drawn.get(key);
    if (known !== undefined) return known;
    this.solved++;
    const shapes = tauten(board);
    const crossing: [number, number][] = [];
    for (let p = 0; p < shapes.length; p++)
      for (let q = p + 1; q < shapes.length; q++) {
        const [sp, sq] = [shapes[p], shapes[q]];
        if (sp === null || sq === null) continue;
        if (board.ropes[p]?.hooks.some((h) => h.rope === q)) continue;
        if (crossings(sp, sq).length > 0) crossing.push([p, q]);
      }
    const out = { shapes, crossing };
    this.drawn.set(key, out);
    return out;
  }

  readonly taut: Taut = (board) => this.of(board).shapes;
}

/** The position `board` stands for: its ropes, and the height order of each
 * pair whose order a crossing shows. */
export function positionKey(board: HookedBoard, memo: ShapeMemo): string {
  const order = memo
    .of(board)
    .crossing.map(([p, q]) => (board.above[p][q] ? "1" : "0"))
    .join("");
  return `${ropesKey(board)}/${order}`;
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

/** `board` after `move`, with every rope it frees taken off. */
export function played(
  board: HookedBoard,
  move: EndMove,
  memo: ShapeMemo,
): HookedBoard {
  const after = moveEnd(board, move, memo.taut);
  if (typeof after === "string")
    throw new Error(`hooked-ropes: a move refused: ${after}`);
  return clear(after, memo.taut);
}

export const cleared = (board: HookedBoard): boolean =>
  board.ropes.every((r) => r === null);

/** What a search spent: the positions it took from its queue, the children
 * it laid, and (through the memo) the shapes it solved. */
export interface SearchWork {
  expanded: number;
  children: number;
}

/** Items by a small whole-number priority, lowest first and first in
 * first out among equals: a queue for each priority beats a heap. One may
 * be pushed below the priority being read, as a child is by a move that lets
 * go of two contacts. */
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
  readonly move: EndMove | null;
  readonly made: number;
  board: HookedBoard | null;
}

/** `node`'s board, with every rope it frees taken off: `start`, or the
 * board before it with its move made. */
function settled(node: Node, start: HookedBoard, memo: ShapeMemo): HookedBoard {
  const { from, move } = node;
  if (from === null || move === null) return clear(start, memo.taut);
  const before = from.board as HookedBoard;
  const laid = laidEnd(before, move, memo.taut);
  if (typeof laid === "string")
    throw new Error(`hooked-ropes: a move refused: ${laid}`);
  return clear(swept(laid, memo.taut(before), move.rope, memo.taut), memo.taut);
}

/** The moves from the start to `node`. */
function lineTo(node: Node): SearchOutcome<EndMove> {
  const line: EndMove[] = [];
  for (let n: Node = node; n.move !== null && n.from !== null; n = n.from)
    line.push(n.move);
  return { kind: "found", line: line.reverse() };
}

/**
 * A short line of moves that clears `board`: best first, each position taken
 * in order of the moves made to it and those still to come as it guesses
 * them, one for each contact, since a move lets go of at most one a pair,
 * and one more to take the ropes off; among equals, in the order reached.
 * The guess is no bound: a move lets go of contacts on several pairs at once.
 * Or a proof that none does (every position reached, none clear), or out of
 * reach once `budget` positions are taken from the queue.
 *
 * A child is queued by its move and its count of contacts
 * (`contactsAfter`), and laid and its shapes solved only when it is taken:
 * most children never are, and laying a board and solving its shapes are
 * nearly all of a move's cost.
 */
export function clearing(
  board: HookedBoard,
  budget: number,
  memo: ShapeMemo = new ShapeMemo(),
  work: SearchWork = { expanded: 0, children: 0 },
): SearchOutcome<EndMove> {
  const queue = new Buckets<Node>();
  const enqueue = (node: Node, contacts: number) =>
    queue.push(node.made + contacts + 1, node);
  const settle = (node: Node) => settled(node, board, memo);
  const fewest = new Map<string, number>();
  enqueue({ from: null, move: null, made: 0, board: null }, 0);
  for (let node = queue.next(); node !== null; node = queue.next()) {
    const now = settle(node);
    if (cleared(now)) return lineTo(node);
    const key = positionKey(now, memo);
    const had = fewest.get(key);
    if (had !== undefined && had <= node.made) continue;
    fewest.set(key, node.made);
    if (++work.expanded > budget) return { kind: "out-of-reach" };
    node.board = now;
    for (const move of endMoves(now)) {
      work.children++;
      const child = { from: node, move, made: node.made + 1, board: null };
      const contacts = contactsAfter(now, move, memo.taut);
      // With no contact the ropes are straight, which costs no solve, and
      // a board that clears is told at once.
      if (contacts === 0 && cleared(settle(child))) return lineTo(child);
      enqueue(child, contacts);
    }
  }
  return { kind: "lost" };
}
