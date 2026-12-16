/**
 * The input of a board numbered along one path (`play.sequence`, upstream's
 * unreleased ascent.c). A number is placed three ways: a press on a placed
 * number selects it, and the next press beside it places the one that
 * follows; a number is typed into the cursor's square; and a rim arrow is
 * dragged onto a square of its line. A drag through empty squares draws a
 * line, and the right button clears, or goes round the two numbers a square
 * can take.
 *
 * What is held, offered and half typed is the `Ui`'s ({@link SequenceUi}),
 * and every move is an edit.
 */

import { UI_UPDATE, type UiUpdate } from "../contract/game.ts";
import type { Point } from "../contract/types.ts";
import type { PointerAction } from "../input/hint-gesture.ts";
import { clearKey } from "../input/key-labels.ts";
import {
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cursorDelta,
  digitOf,
  hideCursor,
  isEraseKey,
  isMouseDown,
  isMouseDrag,
  isMouseRelease,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_NUM_KEYPAD,
  newCursor,
  numpadDirection,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  shearedHexStep,
  stripModifiers,
} from "../input/pointer.ts";
import type { Clues, FillBoard } from "./board.ts";
import type { Edit } from "./edit.ts";
import type { FillUi } from "./play.ts";
import type { FillRenderModule } from "./render/setup.ts";
import {
  joined,
  linesAt,
  NOWHERE,
  numberAt,
  type SequenceFacts,
  segmentsAt,
} from "./sequence.ts";
import type { SequenceLayout } from "./sequence-geometry.ts";
import { type SequenceRender, sequenceRender } from "./sequence-render.ts";
import {
  arrowWay,
  backtrack,
  mayLine,
  newSequenceUi,
  onArrowLine,
  type Read,
  readOf,
  release,
  type SequenceUi,
  seek,
  sequenceUiOf,
} from "./sequence-selection.ts";

/** How far from a square's middle a drag may be and still enter it, in the
 * square's size, taken along both axes: a drag between two diagonal squares
 * then passes through neither beside them. */
const DRAG_REACH = 0.6;

/** The number half typed stops here. */
const MOST_TYPED = 999;

// --- the input --------------------------------------------------------------

/** What the input reads of its draw state. */
interface Tiled {
  readonly tileSize: number;
}

/** What the input reads of the drawing. */
interface Drawn<C> {
  layout(b: FillBoard<C>, ts: number): SequenceLayout;
}

interface SequenceInput<C, D> {
  interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    button: number,
  ): Edit | UiUpdate | null;
  changedState(ui: FillUi, old: FillBoard<C> | null, board: FillBoard<C>): void;
  /** A `Ui` as a board starts with. */
  start(ui: FillUi, board: FillBoard<C>): void;
  /** The middle of the cursor's square, `null` while it is hidden: what it
   * draws reaches the squares around it (`Game.keysActAt`). */
  keysActAt(board: FillBoard<C>, ui: FillUi, ds: D): Point | null;
  /** The taps and keys that write a hint step's numbers. */
  gesture(board: FillBoard<C>, ui: FillUi, ds: D, move: Edit): PointerAction[];
}

/** One press or drag of a button on square `i`, or the keyboard's, with
 * what it reads of the board and the `Ui`. */
interface Pressing<C> {
  readonly board: FillBoard<C>;
  readonly ui: FillUi;
  readonly i: number;
  readonly button: number;
  readonly keyboard: boolean;
  readonly read: Read;
  readonly s: SequenceUi;
  /** The number on square `i`, 0 where there is none. */
  readonly n: number;
  /** The number held, 0 where none is or an arrow is. */
  readonly start: number;
}

const placeAt = (c: number, v: number): Edit => ({ set: [c, v] });

/** Square `c` emptied, its lines taken up with it. */
const clearAt = <C>({ read: { joins, f } }: Pressing<C>, c: number): Edit => ({
  set: [c, 0],
  part: linesAt(joins, f, c).flatMap((q) => [c, q]),
});

/** A line from the square held to `to`, or its taking up where they are
 * joined. */
const lineTo = <C>({ read: { joins, f }, s }: Pressing<C>, to: number): Edit =>
  joined(joins, f.w * f.h, s.held, to)
    ? { part: [s.held, to] }
    : { join: [s.held, to] };

/** Whether an arrow held drops its number on the empty square pressed. */
const canDrop = <C>({ read: { f }, s, i, n }: Pressing<C>): boolean =>
  n === 0 && s.fromArrow && f.open(i) && onArrowLine(s.held, i, f.w, f.h);

/** Whether the press places the number selected on the empty square beside
 * the one held: a square no offer beside it rules the number out of. */
function placesNext<C>({ read: { f, at, offers }, s, i, n }: Pressing<C>): boolean {
  if (n !== 0 || !f.open(i) || s.fromArrow || s.select <= 0) return false;
  if (at[s.select] !== NOWHERE || s.held < 0 || !f.steps[s.held].includes(i))
    return false;
  const offer = offers.get(i);
  return !offer || offer.next === s.select || offer.prev === s.select;
}

/** The number selected, placed beside the one held: held next, past any run
 * already placed beyond it, and pressed again to go round below it. */
function placeNext<C>(p: Pressing<C>): Edit | null {
  const { ui, i, keyboard, read, s, start } = p;
  const { f, at, values, joins } = read;
  if (segmentsAt(values, joins, f, i) === 2) return null;
  const placed = s.select;
  const dir = s.dir;
  const anchor = s.held;
  const move = placeAt(i, placed);
  s.tapCycle =
    start > 1 && placed === start + 1 && at[start - 1] === NOWHERE
      ? { cell: i, anchor, n: start }
      : null;
  s.held = i;
  // Past a run already placed, the number after it is the next one open.
  if (s.skipRuns && dir !== 0) {
    let edge = placed;
    while (edge + dir >= 1 && edge + dir <= f.last && at[edge + dir] >= 0) edge += dir;
    if (edge !== placed) s.held = at[edge];
  }
  if (!keyboard) hideCursor(ui.cursor);
  return move;
}

/** A drag from an arrow, which guides along the arrow's line. */
function guideArrow<C>({ read: { f }, s, i }: Pressing<C>): null {
  const { dx, dy } = arrowWay(s.held, f.w, f.h);
  s.guide = {
    column: dx === 0 ? -1 : i % f.w,
    row: dy === 0 ? -1 : Math.floor(i / f.w),
  };
  return null;
}

/** Whether square `i` holds a number already in sequence with the one held,
 * as far as the selection runs either way. */
const inSequence = <C>({ s, n, start }: Pressing<C>): boolean =>
  n > 0 &&
  start > 0 &&
  ((n > start && s.next.connected && n <= s.next.n) ||
    (n < start && s.prev.connected && n >= s.prev.n));

/** A press or drag that goes on from the square held. */
function onward<C>(p: Pressing<C>): Edit | null {
  const { ui, i, button, keyboard, read, s, n } = p;
  const { f } = read;
  if (s.again !== i) s.again = -1;
  if (s.fromArrow && button === LEFT_DRAG) return guideArrow(p);
  // A drag along numbers already in sequence takes the selection along.
  if (inSequence(p)) {
    s.held = i;
    seek(read, s);
    hideCursor(ui.cursor);
    return null;
  }
  if (placesNext(p)) return placeNext(p);
  if (keyboard && s.dir === 0 && mayLine(read, s.held, i)) {
    const move = lineTo(p, i);
    s.held = i;
    return move;
  }
  if (n === 0 && f.open(i) && button === LEFT_BUTTON) {
    release(s);
    ui.cursor.x = i % f.w;
    ui.cursor.y = Math.floor(i / f.w);
    ui.cursor.visible = true;
    ui.cursorFromKeyboard = keyboard;
    s.held = i;
    backtrack(read, s);
    return null;
  }
  if (s.dir === 0 && !s.fromArrow && mayLine(read, s.held, i)) {
    const move = lineTo(p, i);
    s.held = i;
    hideCursor(ui.cursor);
    return move;
  }
  return null;
}

/** Square `i` emptied by the right button, where it holds what can be. */
const rub = <C>(p: Pressing<C>): Edit | null => {
  const { board, read, s, i, n } = p;
  return s.typingCell < 0 &&
    read.f.open(i) &&
    !board.fixed[i] &&
    (n !== 0 || linesAt(read.joins, read.f, i).length > 0)
    ? clearAt(p, i)
    : null;
};

/** A square pressed again after a number was placed on it: the number
 * below the one it follows, then empty; `null` where the press is
 * none of these. */
function pressedAgain<C>(p: Pressing<C>, cycle: SequenceUi["tapCycle"]): Edit | null {
  const { i, read, s, n } = p;
  if (cycle?.cell !== i || read.values[cycle.anchor] !== cycle.n) return null;
  const lower = cycle.n - 1;
  if (n === cycle.n + 1 && read.at[lower] === NOWHERE) {
    s.again = -1;
    s.tapCycle = cycle;
    s.held = i;
    return placeAt(i, lower);
  }
  if (n === lower) {
    s.again = -1;
    s.held = cycle.anchor;
    return clearAt(p, i);
  }
  return null;
}

/** The left button pressed on square `i`. */
function leftPress<C>(p: Pressing<C>, cycle: SequenceUi["tapCycle"]): Edit | null {
  const { i, keyboard, read, s, n } = p;
  const { f, at } = read;
  s.again = s.held === i ? i : -1;
  // Pressed again: the number above, then the one below, then empty.
  const again = pressedAgain(p, cycle);
  if (again !== null) return again;
  const arrow = f.arrows.get(i);
  if (arrow !== undefined && at[arrow.n] === NOWHERE) {
    release(s);
    s.held = i;
    s.fromArrow = true;
    s.select = arrow.n;
    return null;
  }
  if (!f.open(i)) {
    release(s);
    return null;
  }
  if (n > 0) {
    if (keyboard && !s.fromArrow && mayLine(read, s.held, i)) {
      const move = lineTo(p, i);
      s.held = i;
      return move;
    }
    // One already selected keeps what it offers, so that a drag from it
    // places that and a release can turn it round.
    if (s.held !== i) {
      release(s);
      s.held = i;
      seek(read, s);
    }
    return null;
  }
  if (canDrop(p)) {
    const v = s.select;
    release(s);
    s.held = i;
    return placeAt(i, v);
  }
  return onward(p);
}

/** The left button released on square `i`. */
function leftRelease<C>(p: Pressing<C>): Edit | null {
  const { ui, i, read, s, n } = p;
  const { at } = read;
  s.guide = { column: -1, row: -1 };
  if (
    s.again === i &&
    n > 1 &&
    s.select === n + 1 &&
    at[n - 1] === NOWHERE &&
    at[n + 1] === NOWHERE
  ) {
    // A second press on a number with neither neighbor placed offers the
    // one below, and a third lets it go.
    s.dir = -1;
    s.select = n - 1;
    s.again = -1;
    return null;
  }
  if (s.again === i) {
    release(s);
    if (!ui.cursorFromKeyboard) hideCursor(ui.cursor);
    return null;
  }
  if (canDrop(p)) {
    const v = s.select;
    release(s);
    return placeAt(i, v);
  }
  return null;
}

/** The right button pressed on square `i`: round the two numbers it can
 * take, or empty. */
function rightPress<C>(p: Pressing<C>): Edit | null {
  const { board, i, read, s, n } = p;
  const pair = twoFor(board, read, s, i);
  if (pair !== null) {
    const [low, high] = pair;
    if (n !== high) return placeAt(i, n === low ? high : low);
    // Hold the number the two sit either side of, so that the next press
    // starts round again.
    const middle = (low + high) / 2;
    const anchor = Number.isInteger(middle) ? read.at[middle] : NOWHERE;
    if (anchor >= 0 && read.f.steps[anchor].includes(i)) s.held = anchor;
    return clearAt(p, i);
  }
  if (n === 0 || board.fixed[i]) release(s);
  return rub(p);
}

/** The two numbers the right button goes round on square `i`, lower first,
 * or `null` where it has no two: those either side of a number held beside
 * it, those a line's end counts to, or its own and the one across the only
 * number beside it in sequence. */
function twoFor<C>(
  board: FillBoard<C>,
  read: Read,
  s: SequenceUi,
  i: number,
): readonly [number, number] | null {
  const { f, at, values, offers } = read;
  if (!f.open(i) || board.fixed[i]) return null;
  const v = numberAt(values, f, i);
  const free = (c: number): boolean =>
    c >= 1 && c <= f.last && (at[c] === NOWHERE || at[c] === i);
  const pair = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);
  const held = s.fromArrow ? 0 : numberAt(values, f, s.held);
  if (held > 0 && f.steps[s.held].includes(i)) {
    if (v === 0 || v === held - 1 || v === held + 1) {
      const open = [held - 1, held + 1].filter(free);
      if (open.length === 2) return pair(open[0], open[1]);
    }
  }
  const offer = offers.get(i);
  if (v === 0 && offer && offer.prev > 0 && offer.next > 0)
    return offer.prev === offer.next ? null : pair(offer.prev, offer.next);
  if (v > 0) {
    const beside = f.steps[i]
      .map((q) => numberAt(values, f, q))
      .filter((m) => m > 0 && Math.abs(m - v) === 1);
    if (beside.length === 1) {
      const other = 2 * beside[0] - v;
      if (free(other)) return pair(v, other);
    }
  }
  return null;
}

/** An erase key takes the last digit off the number half typed, and with the
 * last one the typing ends. */
function untypeDigit(s: SequenceUi): UiUpdate {
  s.typingNumber = Math.floor(s.typingNumber / 10);
  if (s.typingNumber === 0) s.typingCell = -1;
  return UI_UPDATE;
}

function sequenceInput<C, D extends Tiled>(
  module: FillRenderModule<C>,
  drawing: Drawn<C>,
  apply: (board: FillBoard<C>, edit: Edit) => FillBoard<C>,
  solved: (board: FillBoard<C>) => boolean,
): SequenceInput<C, D> {
  /** The press or drag of one button on square `i`, or the keyboard's. */
  function press(
    board: FillBoard<C>,
    ui: FillUi,
    i: number,
    button: number,
    keyboard: boolean,
  ): Edit | null {
    const read = readOf(module, board);
    const s = sequenceUiOf(ui);
    const p: Pressing<C> = {
      board,
      ui,
      i,
      button,
      keyboard,
      read,
      s,
      n: numberAt(read.values, read.f, i),
      start: s.fromArrow ? 0 : numberAt(read.values, read.f, s.held),
    };
    const cycle = s.tapCycle;
    if (button !== LEFT_RELEASE && button !== LEFT_DRAG) s.tapCycle = null;
    if (button === LEFT_BUTTON) return leftPress(p, cycle);
    if (button === LEFT_DRAG) return onward(p);
    if (button === LEFT_RELEASE) return leftRelease(p);
    if (button === RIGHT_BUTTON) return rightPress(p);
    return button === RIGHT_DRAG ? rub(p) : null;
  }

  function interpretMove(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    p: Point,
    raw: number,
  ): Edit | UiUpdate | null {
    const read = readOf(module, board);
    const { f } = read;
    const s = sequenceUiOf(ui);
    const ts = ds.tileSize;
    const layout = drawing.layout(board, ts);
    const { w, h } = f;
    const button = stripModifiers(raw);
    let move: Edit | null = null;
    let finishTyping = false;

    if (isMouseDown(button)) {
      hideCursor(ui.cursor);
      finishTyping = true;
    }

    // The number pad moves the cursor, or its digits are the top row's.
    const padStep = s.padMoves ? numpadDirection(raw) : null;
    const key = button & ~MOD_NUM_KEYPAD;
    const squareStep = padStep ?? cursorDelta(key);
    if (squareStep) {
      const step = layout.hex ? shearedHexStep(squareStep, ui.cursor.y, h) : squareStep;
      moveCursor(ui, f, step.dx, step.dy);
      finishTyping = true;
    }
    const cursorSquare = (): number => ui.cursor.y * w + ui.cursor.x;
    const erase = isEraseKey(key);
    move = keySelect(board, ui, key, cursorSquare());
    if (key === CURSOR_SELECT || key === CURSOR_SELECT2) finishTyping = true;

    const digit = padStep ? null : digitOf(key);
    if (digit !== null && ui.cursor.visible)
      return typeDigit(read, s, board.fixed, cursorSquare(), digit);
    if (erase && s.typingCell >= 0) return untypeDigit(s);

    // A key arrives at (0, 0), which is a square: a pointer arm needs a
    // pointer button.
    // A drag beyond reach presses nothing, and makes no move or update.
    if (isMouseDown(button) || isMouseDrag(button) || isMouseRelease(button)) {
      const c = pointedSquare(layout, f, s, p, ts, button);
      if (c !== null) {
        move = press(board, ui, c, button, false);
        finishTyping = true;
      }
    }

    // A number half typed is placed by whatever comes next.
    if (finishTyping && move === null && s.typingCell >= 0)
      return placeTyped(
        read,
        s,
        ui.cursor.visible && !ui.cursorFromKeyboard ? cursorSquare() : -1,
      );

    if (move !== null) return move;
    return finishTyping ? UI_UPDATE : null;
  }

  /** Enter and Backspace stand for the two buttons on the cursor's square,
   * where no number is half typed. */
  function keySelect(
    board: FillBoard<C>,
    ui: FillUi,
    key: number,
    c: number,
  ): Edit | null {
    const keyboard = ui.cursor.visible && ui.cursorFromKeyboard === true;
    const select = key === CURSOR_SELECT || key === CURSOR_SELECT2 || isEraseKey(key);
    if (!select || !keyboard || sequenceUiOf(ui).typingCell >= 0) return null;
    const left = key === CURSOR_SELECT;
    return (
      press(board, ui, c, left ? LEFT_BUTTON : RIGHT_BUTTON, true) ??
      press(board, ui, c, left ? LEFT_RELEASE : RIGHT_RELEASE, true)
    );
  }

  function changedState(
    ui: FillUi,
    old: FillBoard<C> | null,
    board: FillBoard<C>,
  ): void {
    const s = sequenceUiOf(ui);
    const read = readOf(module, board);
    if (
      s.held >= 0 &&
      !s.fromArrow &&
      s.select > 0 &&
      numberAt(read.values, read.f, s.held) === 0
    )
      backtrack(read, s);
    if (solved(board) && (old === null || !solved(old))) release(s);
    else {
      if (s.fromArrow) release(s);
      seek(read, s);
    }
  }

  function start(ui: FillUi, board: FillBoard<C>): void {
    const { f } = readOf(module, board);
    ui.sequence = newSequenceUi();
    // A drag along the squares is this input's own, in what it holds.
    delete ui.drag;
    let c = 0;
    while (c < f.w * f.h - 1 && !f.open(c)) c++;
    ui.cursor = newCursor(c % f.w, Math.floor(c / f.w));
  }

  function keysActAt(board: FillBoard<C>, ui: FillUi, ds: D): Point | null {
    if (!ui.cursor.visible) return null;
    const { f } = readOf(module, board);
    return drawing.layout(board, ds.tileSize).center(ui.cursor.y * f.w + ui.cursor.x);
  }

  /** The taps and keys that write each of a step's numbers, each tried on
   * copies of the board and the `Ui` through this input: a press next to the
   * number held places the one it offers, and a second on the square held
   * lets it go, so what a number needs depends on the live `Ui`. */
  function gesture(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    move: Edit,
  ): PointerAction[] {
    const layout = drawing.layout(board, ds.tileSize);
    const out: Tap[] = [];
    let b = board;
    let u = ui;
    const tapAt = (c: number): Tap => {
      const m = layout.center(c);
      return {
        kind: "click",
        button: "primary",
        at: { x: Math.round(m.x), y: Math.round(m.y) },
      };
    };
    const keyFor = (code: number): Tap => ({ kind: "key", code });
    const set = move.set ?? [];
    for (let k = 0; k < set.length; k += 2) {
      const [cell, n] = [set[k], set[k + 1]];
      const s = sequenceUiOf(u);
      const { f } = readOf(module, b);
      // A number half typed elsewhere would be placed by the first tap, so
      // it is rubbed out a digit at a time.
      const digits = s.typingCell < 0 ? 0 : String(s.typingNumber).length;
      const erase = Array.from({ length: digits }, () => keyFor(clearKey.button));
      const tap = tapAt(cell);
      const typed = [...String(n)].map((d) => keyFor(d.charCodeAt(0)));
      const deselect = s.held >= 0 ? [tapAt(s.held)] : [];
      // A number held away from the square moves the selection off it.
      const away = Array.from(b.values.keys()).find(
        (c) =>
          numberAt(b.values, f, c) > 0 &&
          c !== s.held &&
          c !== s.tapCycle?.cell &&
          !f.steps[c].includes(cell),
      );
      const candidates = [
        [tap],
        [tap, ...typed, tap],
        [...deselect, tap, ...typed, tap],
        [...deselect, ...deselect, tap, ...typed, tap],
        ...(away === undefined ? [] : [[tapAt(away), tap, ...typed, tap]]),
      ];
      let found = false;
      for (const candidate of candidates) {
        const actions = [...erase, ...candidate];
        const r = rehearse(b, u, ds, actions);
        const [made, ...more] = r.moves;
        if (more.length > 0 || made?.set?.join() !== `${cell},${n}`) continue;
        out.push(...actions);
        b = r.board;
        u = r.ui;
        found = true;
        break;
      }
      // Nothing here writes the number: the midend reports the step unplayable.
      if (!found) return [];
    }
    return out;
  }

  /** What a run of taps and keys makes, played through this input on copies. */
  function rehearse(
    board: FillBoard<C>,
    ui: FillUi,
    ds: D,
    actions: readonly Tap[],
  ): { board: FillBoard<C>; ui: FillUi; moves: Edit[] } {
    let b = board;
    const u: FillUi = {
      ...ui,
      cursor: { ...ui.cursor },
      sequence: structuredClone(sequenceUiOf(ui)),
    };
    const moves: Edit[] = [];
    const send = (p: Point, button: number) => {
      const made = interpretMove(b, u, ds, p, button);
      if (made === null || made === UI_UPDATE) return;
      const next = apply(b, made as Edit);
      changedState(u, b, next);
      b = next;
      moves.push(made as Edit);
    };
    for (const a of actions) {
      if (a.kind === "key") send({ x: 0, y: 0 }, a.code);
      else {
        send(a.at, LEFT_BUTTON);
        send(a.at, LEFT_RELEASE);
      }
    }
    return { board: b, ui: u, moves };
  }

  return { interpretMove, changedState, start, keysActAt, gesture };
}

type Tap = Extract<PointerAction, { kind: "key" } | { kind: "click" }>;

/** The square of rim arrow `a`'s line that the pointer is level with, the
 * arrow itself where it is level with none: a drag need not stay on the
 * line. */
function alongArrow(
  layout: SequenceLayout,
  f: SequenceFacts,
  a: number,
  p: Point,
  ts: number,
): number {
  const { dx, dy } = arrowWay(a, f.w, f.h);
  const from = layout.center(a);
  const t = Math.round(
    ((p.x - from.x) * dx + (p.y - from.y) * dy) / ((dx * dx + dy * dy) * ts),
  );
  const x = (a % f.w) + t * dx;
  const y = Math.floor(a / f.w) + t * dy;
  return t > 0 && x >= 0 && x < f.w && y >= 0 && y < f.h ? y * f.w + x : a;
}

/** A digit typed into square `c`, the cursor's, onto the number typed so
 * far there: nothing where the square takes no number. */
function typeDigit(
  { f, values }: Read,
  s: SequenceUi,
  fixed: FillBoard<unknown>["fixed"],
  c: number,
  digit: number,
): UiUpdate | null {
  if (!f.open(c) || fixed[c]) return null;
  if (s.typingCell < 0 && values[c] !== 0) return null;
  const typed = s.typingNumber * 10 + digit;
  release(s);
  s.typingCell = c;
  if (typed <= MOST_TYPED) s.typingNumber = typed;
  return UI_UPDATE;
}

/** Whether pointer `p` is too far from square `c`'s middle for a drag to
 * enter it. */
function beyondReach(layout: SequenceLayout, c: number, p: Point, ts: number): boolean {
  const m = layout.center(c);
  return Math.abs(p.x - m.x) + Math.abs(p.y - m.y) > DRAG_REACH * ts;
}

/** The number half typed, placed where it was typed. Typed into
 * `selected`, the square a press selected (else -1), it stays held. */
function placeTyped(
  { f, at, values }: Read,
  s: SequenceUi,
  selected: number,
): Edit | UiUpdate {
  const c = s.typingCell;
  const typed = s.typingNumber;
  s.typingCell = -1;
  s.typingNumber = 0;
  if (selected === c) {
    s.held = c;
    const above = typed < f.last && at[typed + 1] === NOWHERE;
    s.dir = !above && typed > 1 && at[typed - 1] === NOWHERE ? -1 : 1;
    s.select = typed + s.dir;
  }
  if (values[c] === typed || typed > f.last) return UI_UPDATE;
  return { set: [c, typed] };
}

/** Move the keyboard cursor, keeping to the squares drawn. */
function moveCursor(ui: FillUi, f: SequenceFacts, dx: number, dy: number): void {
  ui.cursor.visible = true;
  ui.cursorFromKeyboard = true;
  const y = Math.max(0, Math.min(ui.cursor.y + dy, f.h - 1));
  let x = Math.max(0, Math.min(ui.cursor.x + dx, f.w - 1));
  const row = Array.from({ length: f.w }, (_, i) => i).filter((i) =>
    f.drawn(y * f.w + i),
  );
  if (row.length === 0) return;
  x = Math.max(row[0], Math.min(x, row[row.length - 1]));
  ui.cursor.x = x;
  ui.cursor.y = y;
}

/** A board numbered along one path, drawn and played. */
export function sequenceBoard<C extends Clues<C>, D extends Tiled>(
  module: FillRenderModule<C>,
  apply: (board: FillBoard<C>, edit: Edit) => FillBoard<C>,
  solved: (board: FillBoard<C>) => boolean,
): { render: SequenceRender<C>; input: SequenceInput<C, D> } {
  const render = sequenceRender(module);
  return { render, input: sequenceInput<C, D>(module, render, apply, solved) };
}

/** The square a pointer button presses: along the arrow held, or under the
 * pointer; none off the squares, where a press lets go of what is held, and
 * none for a drag beyond reach of the square held. */
function pointedSquare(
  layout: SequenceLayout,
  f: SequenceFacts,
  s: SequenceUi,
  p: Point,
  ts: number,
  button: number,
): number | null {
  const c =
    s.fromArrow && !isMouseDown(button)
      ? alongArrow(layout, f, s.held, p, ts)
      : layout.cellAt(p, f.drawn);
  if (c === null) {
    if (isMouseDown(button)) release(s);
    return null;
  }
  const tooFar =
    isMouseDrag(button) && s.held >= 0 && !s.fromArrow && beyondReach(layout, c, p, ts);
  return tooFar ? null : c;
}
