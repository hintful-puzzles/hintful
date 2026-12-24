/**
 * What is held on a board numbered along one path (`input.ts`), and
 * what it makes of the board: the numbers the selection offers, the lines it
 * can draw, and what each square shows because of it.
 */

import type { FillBoard } from "../board.ts";
import type { FillUi } from "../play.ts";
import type { FillRenderModule } from "../render/setup.ts";
import { modeSlot } from "../slot.ts";
import {
  joined,
  joinSlot,
  lineOffers,
  NOWHERE,
  numberAt,
  positionsOf,
  type SequenceFacts,
  segmentsAt,
  sequenceFacts,
} from "./sequence.ts";

/** What the player holds on such a board. Squares are -1 for none, numbers 0. */
export interface SequenceUi {
  /** The square selected: a number's, an empty one, or a rim arrow. */
  held: number;
  /** The number the next square pressed takes. */
  select: number;
  /** Whether `held` is a rim arrow, `select` its number. */
  fromArrow: boolean;
  /** Which way `select` counts from the number held, 0 where neither. */
  dir: -1 | 0 | 1;
  /** The far ends of the gaps on either side of the number held, shown on
   * their squares. */
  next: Target;
  prev: Target;
  typingCell: number;
  typingNumber: number;
  /** The square pressed while already held, which its release acts on. */
  again: number;
  /** A press that placed `n + 1` in `cell` beside `n` at `anchor` while
   * `n - 1` was missing too: pressing `cell` again goes round to `n - 1`,
   * then empty. Any other press ends it. */
  tapCycle: { cell: number; anchor: number; n: number } | null;
  /** The column and row a number dragged from an arrow is over, lit across
   * the drag's way; -1 for none. */
  guide: { column: number; row: number };
  /** The preference: the number pad moves the cursor. */
  padMoves: boolean;
  /** The preference: placing beside a run of numbers moves on to its end. */
  skipRuns: boolean;
}

interface Target {
  n: number;
  /** Whether its square is marked. */
  shown: boolean;
  /** Whether the number held runs unbroken to it. */
  connected: boolean;
}

const noTarget = (): Target => ({ n: 0, shown: false, connected: false });

export function newSequenceUi(): SequenceUi {
  return {
    held: -1,
    select: 0,
    fromArrow: false,
    dir: 0,
    next: noTarget(),
    prev: noTarget(),
    typingCell: -1,
    typingNumber: 0,
    again: -1,
    tapCycle: null,
    guide: { column: -1, row: -1 },
    padMoves: false,
    skipRuns: true,
  };
}

/** What a board numbered along one path keeps in the `Ui`. */
export const sequenceUi = modeSlot<SequenceUi>("sequence");

export const sequenceUiOf = (ui: FillUi): SequenceUi => sequenceUi.of(ui);

export function release(s: SequenceUi): void {
  s.held = -1;
  s.select = 0;
  s.fromArrow = false;
  s.dir = 0;
  s.next = noTarget();
  s.prev = noTarget();
}

// --- the board as read ------------------------------------------------------

export interface Read {
  readonly f: SequenceFacts;
  /** Each number's square (`positionsOf`). */
  readonly at: Int32Array;
  readonly offers: ReturnType<typeof lineOffers>;
  readonly joins: ReadonlySet<number>;
  readonly values: Int16Array;
}

const readsKept = new WeakMap<object, Read>();

export function readOf(module: FillRenderModule, board: FillBoard): Read {
  let read = readsKept.get(board);
  if (read === undefined) {
    const f = sequenceFacts(module, board);
    const joins = joinSlot.of(board);
    read = {
      f,
      joins,
      values: board.values,
      at: positionsOf(board.values, f),
      offers: lineOffers(board.values, joins, f),
    };
    readsKept.set(board, read);
  }
  return read;
}

/** Whether a line may be drawn, or taken away, between the square held and
 * `i`. */
export function mayLine(read: Read, held: number, i: number): boolean {
  const { f, values, joins } = read;
  if (held < 0 || held === i || !f.steps[held].includes(i)) return false;
  if (!f.open(held) || !f.open(i)) return false;
  const from = numberAt(values, f, held);
  const to = numberAt(values, f, i);
  if (from > 0 && to > 0) return false;
  if (f.ties[held].includes(i)) return false;
  if (joined(joins, f.w * f.h, held, i)) return true;
  if (segmentsAt(values, joins, f, held) === 2) return false;
  if (segmentsAt(values, joins, f, i) === 2) return false;
  return offersFit(read, held, i);
}

/** Whether the number held at `held` may go on into square `i`: along a link
 * the board is dealt, or where a line could be drawn. */
const mayStep = (read: Read, held: number, i: number): boolean =>
  held >= 0 && read.f.ties[held].includes(i)
    ? numberAt(read.values, read.f, i) === 0 && offersFit(read, held, i)
    : mayLine(read, held, i);

/** Whether the numbers offered at the ends `held` and `i` of two lines could
 * follow each other. */
function offersFit({ f, values, offers }: Read, held: number, i: number): boolean {
  const from = numberAt(values, f, held);
  const to = numberAt(values, f, i);
  // A line's end already counts from a number, which the new one must fit.
  const oi = offers.get(i);
  const oh = offers.get(held);
  if (from > 0 && oi && oi.next - from !== -1 && oi.prev - from !== 1) return false;
  if (to > 0 && oh && oh.next - to !== -1 && oh.prev - to !== 1) return false;
  return !(oi && oh && oh.next - oi.prev !== -1 && oh.prev - oi.next !== 1);
}

/** The way rim arrow `a` of a board `w` by `h` points. */
export function arrowWay(a: number, w: number, h: number): { dx: number; dy: number } {
  const x = a % w;
  const y = Math.floor(a / w);
  return {
    dx: x === 0 ? 1 : x === w - 1 ? -1 : 0,
    dy: y === 0 ? 1 : y === h - 1 ? -1 : 0,
  };
}

/** Whether the line rim arrow `a` points along passes square `c`. */
export function onArrowLine(a: number, c: number, w: number, h: number): boolean {
  const { dx, dy } = arrowWay(a, w, h);
  const x = (c % w) - (a % w);
  const y = Math.floor(c / w) - Math.floor(a / w);
  if (dx === 0) return x === 0;
  if (dy === 0) return y === 0;
  return Math.abs(x) === Math.abs(y);
}

/** What a square shows beside what the board holds: the number there, or one
 * offered for it (`offered`), and under the keyboard whether a line can be
 * drawn to it (`line`) or the one there taken away (`unline`). */
export interface Shown {
  readonly n: number;
  readonly offered: boolean;
  readonly mark: "line" | "unline" | null;
}

/** What square `c` shows of the number held beside it: that number, or on an
 * empty square with nothing to place, the line the keyboard would draw. */
function heldOn(
  read: Read,
  s: SequenceUi,
  keyboard: boolean,
  c: number,
): Pick<Shown, "n" | "mark"> {
  const n = numberAt(read.values, read.f, c);
  if (s.fromArrow || !mayStep(read, s.held, c)) return { n, mark: null };
  if (n === 0 && s.select > 0 && read.at[s.select] === NOWHERE)
    return { n: s.select, mark: null };
  return { n, mark: keyboard && mayLine(read, s.held, c) ? "line" : null };
}

/** What each square of `board` shows under `ui`. */
export function shownOn(
  module: FillRenderModule,
  board: FillBoard,
  ui: FillUi,
): (c: number) => Shown {
  const read = readOf(module, board);
  const { f, values, offers, joins } = read;
  const s = sequenceUiOf(ui);
  const keyboard = ui.cursor.visible && ui.cursorFromKeyboard === true;
  const cursor = ui.cursor.y * f.w + ui.cursor.x;
  return (c) => {
    const own = numberAt(values, f, c);
    if (!f.open(c)) return { n: 0, offered: false, mark: null };
    if (s.typingCell === c) return { n: s.typingNumber, offered: false, mark: null };
    let { n, mark } = heldOn(read, s, keyboard, c);
    const offer = offers.get(c);
    if (
      offer &&
      !(n === 0 && mark === "line") &&
      offer.next !== n &&
      offer.prev !== n
    ) {
      n = 0;
      mark = null;
    }
    if (n === 0 && mark === null && s.fromArrow && onArrowLine(s.held, c, f.w, f.h))
      n = s.select;
    // A square already joined to the one held offers to part, under the
    // cursor alone.
    if (mark === "line" && joined(joins, f.w * f.h, c, s.held))
      mark = c === cursor ? "unline" : null;
    return { n, offered: n !== own, mark };
  };
}

/** The squares marked as the far ends of the gaps round the number held. */
export function targetSquares(
  module: FillRenderModule,
  board: FillBoard,
  ui: FillUi,
): Set<number> {
  const { at } = readOf(module, board);
  const s = sequenceUiOf(ui);
  const out = new Set<number>();
  for (const t of [s.next, s.prev])
    if (t.shown && t.n > 0 && at[t.n] >= 0) out.add(at[t.n]);
  return out;
}

// --- the selection ----------------------------------------------------------

/** Set what the square held offers: the number after or before it, and the
 * far ends of the gaps on each side. An empty square offers none, a line's end
 * too: what follows it is a number away. */
export function seek(read: Read, s: SequenceUi): void {
  const { f, at, values } = read;
  const start = s.held >= 0 ? numberAt(values, f, s.held) : 0;
  s.next = noTarget();
  s.prev = noTarget();
  if (start <= 0) {
    s.select = 0;
    return;
  }
  const placed = (n: number): boolean => at[n] !== NOWHERE;
  let hasNext = start === f.last || placed(start + 1);
  let hasPrev = start === 1 || placed(start - 1);
  // A number with neither neighbor placed offers the next one.
  s.dir = hasNext && hasPrev ? 0 : hasNext ? -1 : 1;
  s.select = start + s.dir;

  let next = start;
  do next++;
  while (next + 1 <= f.last && !placed(next));
  let prev = start;
  do prev--;
  while (prev - 1 >= 1 && !placed(prev));

  hasPrev = start === 1 || Math.abs(prev - start) === 1;
  hasNext = start === f.last || Math.abs(next - start) === 1;
  const connected = hasNext && hasPrev;
  s.next = { n: next, shown: !hasNext || hasPrev, connected };
  s.prev = { n: prev, shown: !hasPrev || hasNext, connected };
  // The ends of the run the number held is part of.
  if (hasNext) {
    while (s.next.n + 1 <= f.last && placed(s.next.n + 1)) s.next.n++;
    if (s.next.n === f.last) s.next.shown = false;
  }
  if (hasPrev) {
    while (s.prev.n - 1 >= 1 && placed(s.prev.n - 1)) s.prev.n--;
    if (s.prev.n === 1) s.prev.shown = false;
  }
  if (s.next.n > f.last) s.next.n = 0;
  if (s.prev.n < 1) s.prev.n = 0;
}

/** Take the selection back to a number still placed, after the square held
 * was emptied, and offer the one after it again. */
export function backtrack(read: Read, s: SequenceUi): void {
  const { f, at } = read;
  let n = s.select;
  if (s.dir === 0 || n <= 0) {
    s.dir = 0;
    seek(read, s);
    return;
  }
  do {
    n -= s.dir;
    s.held = n >= 1 && n <= f.last && at[n] >= 0 ? at[n] : -1;
  } while (n > 1 && n < f.last && s.held < 0);
  s.select = n + s.dir;
  seek(read, s);
}
