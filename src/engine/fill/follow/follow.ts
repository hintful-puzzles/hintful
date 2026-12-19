/**
 * A board of linked chains (`play.follow`, upstream signpost.c's): each
 * square's value names the square it links to, and the squares a chain runs
 * through are numbered from a given number on it, or lettered where it has
 * none. The board makes the link between a number and the next itself.
 *
 * A number is held as `set * (n + 1) + offset`, `n` the squares: set 0 is the
 * numbers of the sequence, and any other a lettered chain, its squares
 * counted from `offset`. 0 is a square in no chain.
 */

import type { ClueList } from "../../solve/describe-runtime.ts";
import type { FillBoard, FillModule } from "../board.ts";
import { spaceOf } from "../space.ts";
import { boardSlot } from "../state.ts";

/** Each square's number, derived from its links and the numbers it showed
 * before. */
export const chainSlot = boardSlot<Int32Array>("follow");

/** The board's links and the clues they are read with. */
export interface Chains {
  /** The square each square links to, -1 for none. */
  readonly next: Int32Array;
  /** The square that links into each, -1 for none. */
  readonly prev: Int32Array;
  /** Each square's given number, -1 where it has none. */
  readonly given: Int32Array;
  /** Each square's arrow, 1 up and on clockwise to 8. */
  readonly arrow: Int32Array;
  /** The value of square `c` that links it to `to`, 0 where none does. */
  valueTo(c: number, to: number): number;
  /** The square value `d` links square `c` to, -1 for none. */
  target(c: number, d: number): number;
}

export function chainsOf(module: FillModule, board: FillBoard): Chains {
  const { follow } = module.play ?? {};
  const { toOf } = module;
  if (follow === undefined || toOf === undefined)
    throw new Error("follow: the board links no chains");
  const sp = spaceOf(module, board);
  const n = board.values.length;
  const listOf = (kind: string) => board.dealt[kind] as ClueList;
  const given = Int32Array.from(
    { length: n },
    (_, c) => listOf(follow.number).valueAt[c],
  );
  const arrow = Int32Array.from(
    { length: n },
    (_, c) => listOf(follow.arrow).valueAt[c],
  );
  const target = (c: number, d: number): number =>
    d > 0 ? toOf(sp, board.dealt, c, d) : -1;
  const next = Int32Array.from(board.values, (d, c) => target(c, d));
  const prev = new Int32Array(n).fill(-1);
  next.forEach((to, c) => {
    if (to >= 0) prev[to] = c;
  });
  // A value is a distance along the arrow, so at most the longer side.
  const top = board.w + board.h;
  const valueTo = (c: number, to: number): number => {
    for (let d = 1; d < top; d++) if (target(c, d) === to) return d;
    return 0;
  };
  return { next, prev, given, arrow, valueTo, target };
}

/** The squares of the chain headed at `head`, in link order; a loop ends
 * where it comes round. */
export function chainFrom(chains: Chains, head: number): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (let c = head; c >= 0 && !seen.has(c); c = chains.next[c]) {
    seen.add(c);
    out.push(c);
  }
  return out;
}

/** The set a number is in: 0 the sequence's, else a lettered chain's. */
export const setOfNumber = (n: number, num: number): number =>
  Math.floor(num / (n + 1));

/** A square's number as the board writes it: the number, or its chain's
 * letters and how far along the chain it is. */
export function chainLabel(n: number, num: number): string {
  if (num <= 0) return "";
  let set = setOfNumber(n, num);
  if (set === 0) return String(num);
  const offset = num % (n + 1);
  let letters = "";
  do {
    set--;
    letters = String.fromCharCode((set % 26) + 97) + letters;
    set = Math.floor(set / 26);
  } while (set);
  return offset === 0 ? letters : `${letters}+${offset}`;
}

/** Whether the links break a chain: it runs into a loop, or two given
 * numbers on it disagree. */
export function chainsBroken(chains: Chains): boolean {
  const n = chains.next.length;
  const reached = new Uint8Array(n);
  for (let head = 0; head < n; head++) {
    if (chains.prev[head] >= 0) continue;
    let start: number | null = null;
    for (const c of chainFrom(chains, head)) reached[c] = 1;
    for (const [offset, c] of chainFrom(chains, head).entries()) {
      if (chains.given[c] < 0) continue;
      if (start !== null && start !== chains.given[c] - offset) return true;
      start = chains.given[c] - offset;
    }
  }
  // A square no head reaches lies on a loop.
  return reached.includes(0);
}

interface Head {
  readonly at: number;
  readonly squares: readonly number[];
  start: number;
  /** The chain has a start to keep: a given's, or its set's. */
  readonly kept: boolean;
}

/** The start the chain headed at `at` asks for, given each square's number
 * before (upstream's `head_number`). */
function headOf(chains: Chains, num: Int32Array, at: number): Head {
  const squares = chainFrom(chains, at);
  const n = num.length;
  const startOf = (set: number) => set * (n + 1);
  const head = (start: number, kept: boolean): Head => ({ at, squares, start, kept });

  const offset = squares.findIndex((c) => chains.given[c] >= 0);
  if (offset >= 0) return head(chains.given[squares[offset]] - offset, true);
  const second = squares[1];
  if (num[at] === 0 && second !== undefined && num[second] > n)
    return head(startOf(setOfNumber(n, num[second])), true);
  if (num[at] <= n) return head(0, false);

  // A lettered chain keeps the head's set, unless the head's run of it is the
  // shorter part of the chain. Both halves of a split chain keep it, and one
  // is lettered again after.
  const own = setOfNumber(n, num[at]);
  let set = own;
  for (let k = 1; k < squares.length; k++) {
    // A square in no chain before has no set to offer.
    if (num[squares[k]] === 0) continue;
    const other = setOfNumber(n, num[squares[k]]);
    if (other !== own) {
      if (k < squares.length - k) set = other;
      break;
    }
  }
  return head(startOf(set), true);
}

/** Kept heads first, then low sets, then long chains, then the later square. */
const headOrder = (a: Head, b: Head): number => {
  if (a.kept !== b.kept) return a.kept ? -1 : 1;
  return a.start - b.start || b.squares.length - a.squares.length || b.at - a.at;
};

/** Each square's number on the board the links make, `before` the numbers it
 * showed, which a lettered chain keeps its letter by. */
function numbersOfChains(chains: Chains, before: Int32Array): Int32Array {
  const n = before.length;
  const num = Int32Array.from(before);
  for (let c = 0; c < n; c++)
    if (chains.given[c] >= 0) num[c] = chains.given[c];
    else if (chains.prev[c] < 0 && chains.next[c] < 0) num[c] = 0;

  const heads: Head[] = [];
  for (let c = 0; c < n; c++)
    if (chains.prev[c] < 0 && chains.next[c] >= 0) heads.push(headOf(chains, num, c));
  heads.sort(headOrder);

  const setOf = (h: Head) => setOfNumber(n, h.start);
  const freeSet = (): number => {
    for (let set = 1; set < n; set++)
      if (!heads.some((h) => setOf(h) === set)) return set;
    return 0;
  };
  // Back to front, so the heads sorted first keep their sets.
  for (let m = heads.length - 1; m >= 0; m--) {
    const duplicate = m !== 0 && heads[m].start === heads[m - 1].start;
    if (duplicate || !heads[m].kept) heads[m].start = freeSet() * (n + 1);
  }
  for (const h of heads)
    h.squares.forEach((c, offset) => {
      if (chains.given[c] < 0) num[c] = h.start + offset;
    });
  return num;
}

/**
 * `after`, a move's board (a dealt board's from itself), with its numbers
 * derived and the board's own links made: a number's square links to the next
 * number's where its value can name it, and any other link into that square
 * is taken off.
 */
export function settleFollow(
  module: FillModule,
  before: FillBoard,
  after: FillBoard,
): FillBoard {
  const n = after.values.length;
  const chains = chainsOf(module, after);
  const num = numbersOfChains(chains, chainSlot.of(before));
  const at = new Int32Array(n + 1).fill(-1);
  num.forEach((v, c) => {
    if (v > 0 && v <= n) at[v] = c;
  });
  const values = after.values.slice();
  for (let k = 1; k < n; k++) {
    const from = at[k];
    const to = at[k + 1];
    if (from < 0 || to < 0 || after.fixed[from]) continue;
    const d = chains.valueTo(from, to);
    if (d === 0) continue;
    const into = chains.prev[to];
    if (into >= 0 && into !== from && !after.fixed[into]) values[into] = 0;
    values[from] = d;
  }
  return chainSlot.put({ ...after, values }, num);
}
