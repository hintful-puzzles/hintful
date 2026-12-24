/**
 * What a board numbered along one path (`play.sequence`) is read as, by its
 * input and its drawing alike: which squares are walls or the rim's arrows,
 * where each number is, and the lines the player draws through empty squares
 * (upstream's unreleased ascent.c).
 *
 * A number is a square's value, `1` to the path's last; `0` is an empty
 * square. A line joins two squares the path may step between, and is kept
 * apart from the answer: it stands for "these two are consecutive" before
 * either number is known. The board keeps the lines tidy after each move
 * ({@link settleLines}): none between two numbers, none at a square that
 * would take a third, and a number filled in where a line from a numbered
 * square forces it.
 *
 * A link the board is dealt says the same of its two squares, and is the
 * puzzle's: the player neither draws nor takes it away, and it fills in
 * nothing.
 */

import { offOutline, outlineOn } from "../../solve/describe-runtime/outline.ts";
import type { GridSpace } from "../../solve/describe-runtime.ts";
import type { ClueKind, FillBoard } from "../board.ts";
import type { FillRenderModule } from "../render/setup.ts";
import { listOf, spaceOf } from "../space.ts";
import { boardSlot } from "../state.ts";

/** The lines the player drew between squares. */
export const joinSlot = boardSlot<ReadonlySet<number>>("sequence");

/** A square no number is on, and a number on no square. */
export const NOWHERE = -1;
/** A number on two squares or more. */
const TWICE = -2;
/** A path end's offer past either end of the path. */
export const PAST_END = -1;

export interface SequenceFacts {
  readonly w: number;
  readonly h: number;
  readonly walls: ReadonlySet<number>;
  /** The rim's arrows, each square to its clue's index and number. */
  readonly arrows: ReadonlyMap<number, { readonly k: number; readonly n: number }>;
  /** The squares off the outline. */
  readonly off: ReadonlySet<number>;
  /** Whether square `c` is drawn: of the outline, or an arrow. */
  drawn(c: number): boolean;
  /** Whether square `c` takes a number. */
  open(c: number): boolean;
  /** The last number of the path. */
  readonly last: number;
  /** The squares the path may go to from each. */
  readonly steps: readonly (readonly number[])[];
  /** The links the board is dealt, each by its edge's number, to its two
   * squares. */
  readonly links: ReadonlyMap<number, readonly [number, number]>;
  /** The squares each square is linked to. */
  readonly ties: readonly (readonly number[])[];
}

/** Kept by the clues, which every board of one game shares. */
const factsKept = new WeakMap<object, SequenceFacts>();

/** The links the board is dealt, and the squares each square is linked to. */
function linksOf(
  module: FillRenderModule,
  sp: GridSpace,
  { dealt }: FillBoard,
): Pick<SequenceFacts, "links" | "ties"> {
  const kind = module.play?.sequence?.links?.clue as ClueKind | undefined;
  const at = kind === undefined ? [] : [...listOf(dealt, kind).at];
  const links = new Map(
    at.map((e) => [e, [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]] as const] as const),
  );
  const ties: number[][] = sp.cells.map(() => []);
  for (const [a, b] of links.values()) {
    ties[a].push(b);
    ties[b].push(a);
  }
  return { links, ties };
}

export function sequenceFacts(
  module: FillRenderModule,
  board: FillBoard,
): SequenceFacts {
  const known = factsKept.get(board.dealt as object);
  if (known !== undefined) return known;
  const deal = module.deal;
  const sp = spaceOf(module, board);
  const { w, h } = board;
  const on =
    deal?.outline === undefined
      ? null
      : outlineOn(
          deal.outline,
          board.dealt as unknown as Record<string, number>,
          board.variations,
        );
  const off = new Set(on === null ? [] : offOutline(on, w, h));
  const wallKind = deal?.outline?.off as ClueKind | undefined;
  // A description with no outline states its walls in the number kind's
  // complement alone, so every square is drawn.
  const walls = new Set(wallKind === undefined ? [] : listOf(board.dealt, wallKind).at);
  const arrowKind = deal?.move?.to as ClueKind | undefined;
  const arrowList =
    arrowKind === undefined ? undefined : listOf(board.dealt, arrowKind);
  const arrows = new Map(
    Array.from(arrowList?.at ?? [], (c, k) => [c, { k, n: arrowList?.v[k] ?? 0 }]),
  );
  if (module.tourSteps === undefined)
    throw new Error("play sequence: the deal samples no tour");
  const open = (c: number): boolean => !walls.has(c) && !arrows.has(c) && !off.has(c);
  const facts: SequenceFacts = {
    w,
    h,
    walls,
    arrows,
    off,
    drawn: (c) => !off.has(c) || arrows.has(c),
    open,
    last: sp.cells.filter(open).length,
    steps: module.tourSteps(sp, board.dealt),
    ...linksOf(module, sp, board),
  };
  factsKept.set(board.dealt as object, facts);
  return facts;
}

/** The number on square `c`, 0 where it has none. */
export const numberAt = (
  values: ArrayLike<number>,
  f: SequenceFacts,
  c: number,
): number => (c >= 0 && f.open(c) && values[c] <= f.last ? values[c] : 0);

/** Where each number is, by number: its square, {@link NOWHERE} or
 * {@link TWICE}. */
export function positionsOf(values: ArrayLike<number>, f: SequenceFacts): Int32Array {
  const at = new Int32Array(f.last + 2).fill(NOWHERE);
  for (let c = 0; c < f.w * f.h; c++) {
    const n = numberAt(values, f, c);
    if (n > 0) at[n] = at[n] === NOWHERE ? c : TWICE;
  }
  return at;
}

// --- the drawn lines ---------------------------------------------------

/** The key a line between squares `a` and `b` is kept under. */
const lineKey = (size: number, a: number, b: number): number =>
  Math.min(a, b) * size + Math.max(a, b);

/** The two squares of line `key`. */
export const lineEnds = (size: number, key: number): [number, number] => [
  Math.floor(key / size),
  key % size,
];

export const joined = (
  joins: ReadonlySet<number>,
  size: number,
  a: number,
  b: number,
): boolean => joins.has(lineKey(size, a, b));

/** `joins` with the line between `a` and `b` drawn or taken away. */
export function setLine(
  joins: Set<number>,
  size: number,
  a: number,
  b: number,
  on: boolean,
): void {
  if (on) joins.add(lineKey(size, a, b));
  else joins.delete(lineKey(size, a, b));
}

/** The squares a line runs to from `c`. */
export const linesAt = (
  joins: ReadonlySet<number>,
  f: SequenceFacts,
  c: number,
): number[] => f.steps[c].filter((p) => joined(joins, f.w * f.h, c, p));

/** The squares the path is known to step to from `c`: along the lines the player
 * drew and the links the board is dealt. */
const waysAt = (joins: ReadonlySet<number>, f: SequenceFacts, c: number): number[] =>
  f.links.size === 0 ? linesAt(joins, f, c) : [...linesAt(joins, f, c), ...f.ties[c]];

/** How much of the path square `c` already has, of the two sides a square has:
 * the path's own end, a line or a link to a number not beside its own in the
 * sequence, and each neighbor's number placed on the board. A wall has both. */
export function segmentsAt(
  values: ArrayLike<number>,
  joins: ReadonlySet<number>,
  f: SequenceFacts,
  c: number,
): number {
  if (!f.open(c)) return 2;
  const n = numberAt(values, f, c);
  let count = n === 1 || n === f.last ? 1 : 0;
  for (const p of waysAt(joins, f, c)) {
    const m = numberAt(values, f, p);
    if (n === 0 || m === 0 || Math.abs(n - m) !== 1) count++;
  }
  if (n > 0)
    for (let p = 0; p < f.w * f.h; p++) {
      const m = numberAt(values, f, p);
      if (m > 0 && Math.abs(m - n) === 1) count++;
    }
  return count;
}

/** The first number met following the lines and links from `c`, not going back to
 * `prev` (-1 for either way), and how many squares along it is. `n` is 0 at a
 * dead end. No square has more than two ({@link settleLines}). */
function followLines(
  values: ArrayLike<number>,
  joins: ReadonlySet<number>,
  f: SequenceFacts,
  c: number,
  prev: number,
): { n: number; length: number } {
  let at = c;
  let from = prev;
  let start = prev;
  let length = 0;
  while (numberAt(values, f, at) === 0 && at !== start) {
    const to = waysAt(joins, f, at).find((p) => p !== from);
    if (to === undefined) return { n: 0, length };
    from = at;
    at = to;
    length++;
    if (start < 0) start = from;
  }
  return { n: numberAt(values, f, at), length };
}

/** The numbers an empty square at the open end of a line can take: counting
 * back and on from the number the line leads to, {@link PAST_END} where that
 * passes an end of the path, or a number placed already. */
export function lineOffers(
  values: ArrayLike<number>,
  joins: ReadonlySet<number>,
  f: SequenceFacts,
): Map<number, { readonly prev: number; readonly next: number }> {
  const out = new Map<number, { prev: number; next: number }>();
  if (joins.size === 0 && f.links.size === 0) return out;
  const at = positionsOf(values, f);
  /** The number `length` from `n` one way, where each up to it is missing. */
  const counted = (n: number, dir: -1 | 1, length: number): number => {
    for (let k = 1; k <= length; k++) {
      const m = n + dir * k;
      if (m < 1 || m > f.last || at[m] !== NOWHERE) return PAST_END;
    }
    return n + dir * length;
  };
  for (let c = 0; c < f.w * f.h; c++) {
    if (!f.open(c) || numberAt(values, f, c) !== 0) continue;
    if (waysAt(joins, f, c).length === 0) continue;
    if (segmentsAt(values, joins, f, c) === 2) continue;
    const { n, length } = followLines(values, joins, f, c, -1);
    if (n === 0) continue;
    out.set(c, { prev: counted(n, -1, length), next: counted(n, 1, length) });
  }
  return out;
}

/** Take away the lines no line should be: between two numbers, and every
 * line of a numbered square that has more than it takes. */
function cleanLines(
  values: ArrayLike<number>,
  joins: Set<number>,
  f: SequenceFacts,
): void {
  const size = f.w * f.h;
  for (let c = 0; c < size; c++) {
    if (numberAt(values, f, c) === 0) continue;
    for (const p of linesAt(joins, f, c))
      if (numberAt(values, f, p) !== 0) setLine(joins, size, c, p, false);
    if (segmentsAt(values, joins, f, c) > 2)
      for (const p of linesAt(joins, f, c)) setLine(joins, size, c, p, false);
  }
}

/** Number the empty squares the lines from a numbered square force; whether
 * any was. A dealt link numbers none: the player could not empty the square
 * again, where a line they drew goes with it. */
function numberAlongLines(
  values: Int16Array,
  joins: ReadonlySet<number>,
  f: SequenceFacts,
): boolean {
  const at = positionsOf(values, f);
  let placed = false;
  for (let n = 1; n <= f.last; n++) {
    const c = at[n];
    if (c < 0) continue;
    // With one of its two neighbors in the sequence already placed, a line
    // out of a square leads to the other.
    let other = 0;
    if (n === 1 || at[n - 1] >= 0) other = n < f.last ? n + 1 : 0;
    if (n === f.last || at[n + 1] >= 0) other = n - 1;
    for (const p of linesAt(joins, f, c)) {
      if (other !== 0 && numberAt(values, f, p) === 0) {
        values[p] = other;
        placed = true;
      } else {
        const { n: far } = followLines(values, joins, f, p, c);
        if (far !== 0 && Math.abs(n - far) > 1 && numberAt(values, f, p) === 0) {
          values[p] = n < far ? n + 1 : n - 1;
          placed = true;
        }
      }
    }
  }
  return placed;
}

/** `board`, after a move, with its lines tidied and the numbers they force
 * filled in. */
export function settleLines(module: FillRenderModule, board: FillBoard): FillBoard {
  const was = joinSlot.of(board);
  if (was.size === 0) return board;
  const f = sequenceFacts(module, board);
  const values = board.values.slice();
  const joins = new Set(was);
  do cleanLines(values, joins, f);
  while (numberAlongLines(values, joins, f));
  return joinSlot.put({ ...board, values }, joins);
}
