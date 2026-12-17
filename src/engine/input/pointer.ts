/**
 * Shared pointer and key button codes, and the predicates and cursor helpers
 * built on them. The codes match `PuzzleButton` in `./types.ts`.
 */

import type { Point } from "../contract/types.ts";

// --- button codes (matching PuzzleButton values) -------------------

// Two buttons and no middle one: a finger has a tap and a long press, and a
// mouse the two buttons, so these are all a game can ask of both. Upstream's
// middle-button codes (0x0201, 0x0204, 0x0207) are left unused, not reused.
export const LEFT_BUTTON = 0x0200;
export const RIGHT_BUTTON = 0x0202;
export const LEFT_DRAG = 0x0203;
export const RIGHT_DRAG = 0x0205;
export const LEFT_RELEASE = 0x0206;
export const RIGHT_RELEASE = 0x0208;
export const CURSOR_UP = 0x0209;
export const CURSOR_DOWN = 0x020a;
export const CURSOR_LEFT = 0x020b;
export const CURSOR_RIGHT = 0x020c;
export const CURSOR_SELECT = 0x020d;
export const CURSOR_SELECT2 = 0x020e;
/** Not upstream's: toggle the game's pencil mode. The one code for it in every
 * game that has one, sent by the on-screen Marks key (`key-labels.ts`
 * `pencilModeKey`) and by the app's bare P shortcut, so the mode is reached the
 * same way however a game uses its buttons. */
export const PENCIL_MODE_BUTTON = 0x0216;
/** Not upstream's: the Mark-all press, which upstream made the letter `M`. A
 * code of its own because a letter is a value in some games (Solo's 22,
 * Group's thirteenth element), and the control must never type one. The
 * midend answers it from `Game.markAll`; no game's `interpretMove` is asked. */
export const MARK_ALL_BUTTON = 0x0217;

/** Is `button` the letter upstream gave the Mark-all press, in either case?
 * The midend makes the press for it on a board whose keypad has no such
 * letter. Takes a modifier-stripped button. */
export function isMarkAllLetter(button: number): boolean {
  return button === 0x4d || button === 0x6d;
}

// --- mouse button class predicates (upstream IS_MOUSE_* macros) ----

// Each takes an already modifier-stripped button.

/** True for `LEFT_BUTTON` / `RIGHT_BUTTON` (a press). */
export function isMouseDown(button: number): boolean {
  return button === LEFT_BUTTON || button === RIGHT_BUTTON;
}

/** True for `LEFT_DRAG` / `RIGHT_DRAG`. */
export function isMouseDrag(button: number): boolean {
  return button === LEFT_DRAG || button === RIGHT_DRAG;
}

/** True for `LEFT_RELEASE` / `RIGHT_RELEASE`. */
export function isMouseRelease(button: number): boolean {
  return button === LEFT_RELEASE || button === RIGHT_RELEASE;
}

// --- the erase and cancel keys -------------------------------------

/** Upstream's `'\b'`. **This frontend never sends it** — see {@link isEraseKey}. */
export const BACKSPACE = 8;
/** Escape, delivered whenever no pointer gesture is in flight (`app-shell` spec,
 * "Escape reaches the puzzle when there is no gesture to cancel"). */
export const ESCAPE = 27;
/** What `puzzleKeyMap` actually sends for Backspace, Delete **and** Clear. */
export const DELETE = 127;

/**
 * **"Rub this out"**: clear a cell, delete a typed digit.
 *
 * Shared because getting it wrong is invisible. Upstream writes
 * `button == '\b'`, and a faithful transcription is a **key that can never
 * fire**: this frontend maps Backspace to `127`, not `8`, so an `8`-only test
 * leaves a keyboard player no way to correct a typo.
 *
 * Both codes are accepted: `8` costs nothing and keeps upstream's binding true
 * for any frontend that does send it. The point is that no game decides this
 * again from memory (docs/input.md § "The numeric keypad never arrives").
 */
export function isEraseKey(button: number): boolean {
  return button === BACKSPACE || button === DELETE;
}

/**
 * **"Put it back down"** — abandon a drag or a keyboard selection, without
 * erasing anything.
 *
 * The erase keys plus Escape. A game with both an erase and a cancel meaning
 * tests them in separate branches; a game with only one of them uses only that
 * predicate. Exemplars: `slide` (cancel a keyboard grab), `pearl` and `rect`
 * (abandon a drag).
 */
export function isCancelKey(button: number): boolean {
  return button === ESCAPE || isEraseKey(button);
}

// --- the digit keys ------------------------------------------------

/**
 * **"Which digit is this key?"**: `0`–`9` for a digit key, `null` for anything
 * else.
 *
 * One frontend fact, answered here so no game spells the character range
 * again; hand-written copies disagreed about whether it began at `0` or `1`.
 * The guard in `emittable-keys.test.ts` keys on the literal codes rather than
 * on this name, so a hand-written copy is still caught.
 *
 * What this deliberately does **not** answer is the game's own half of the
 * question: the **bound** (`<= w`, `< n`, the cell's region size) and the
 * **meaning of `0`** (a clear in Seismic and Crossing, ten in Guess, sixteen in
 * Bridges, one more typed digit in Ascent). Those differ between games for
 * reasons about the puzzle, so each game keeps them beside its call.
 *
 * Modifier bits are looked through, because a numpad digit with Num Lock on
 * arrives as `MOD_NUM_KEYPAD | '7'` and *is* a press of 7: the keypad is a
 * convenience route to the same digit, never a different key
 * (docs/input.md § "The numeric keypad never arrives"). A game that gives
 * the **numpad's** digits another meaning — Ascent, Bricks, Cube and Twiddle use
 * them as a direction pad — resolves those before asking
 * ({@link numpadDirection}).
 */
export function digitOf(button: number): number | null {
  const base = stripModifiers(button);
  return base >= 0x30 && base <= 0x39 ? base - 0x30 : null;
}

// --- keyboard modifier masks (upstream puzzles.h) ------------------

// These arrive on keys only. A pointer press carries none, and nothing marks
// one as a finger's: a game sees a tap exactly as it sees a click. Upstream's
// `MOD_STYLUS` (0x0800) is left unused, not reused.
export const MOD_CTRL = 0x1000;
export const MOD_SHFT = 0x2000;
export const MOD_NUM_KEYPAD = 0x4000;
/** All modifier bits — `button & ~MOD_MASK` recovers the base button. */
export const MOD_MASK = 0x7000;

/** Strip every keyboard modifier bit, returning the base button code. */
export function stripModifiers(button: number): number {
  return button & ~MOD_MASK;
}

/**
 * `button` without its Shift, or `null` where there is none to take off or it
 * is the player's gesture.
 *
 * On a character Shift is how the keyboard spells it: the frontend sends `D`
 * with `MOD_SHFT` set, and a game comparing against `'D'` would never match.
 * On an arrow it is a gesture of its own, so a game that declines Shift+arrow
 * has said no to that gesture and is not asked about the plain arrow.
 */
export function withoutShift(button: number): number | null {
  if ((button & MOD_SHFT) === 0) return null;
  const base = stripModifiers(button);
  const pointer = isMouseDown(base) || isMouseDrag(base) || isMouseRelease(base);
  return pointer || isCursorMove(base) ? null : button & ~MOD_SHFT;
}

// --- cursor movement -----------------------------------------------

/** Unit grid delta for a cursor-direction button, or `null` for any
 * other button. Per-game clamping, bounds, obstacle-skipping, and lock
 * modes stay local to each game; only the button→delta mapping is
 * shared. */
export function cursorDelta(button: number): { dx: number; dy: number } | null {
  switch (button) {
    case CURSOR_UP:
      return { dx: 0, dy: -1 };
    case CURSOR_DOWN:
      return { dx: 0, dy: 1 };
    case CURSOR_LEFT:
      return { dx: -1, dy: 0 };
    case CURSOR_RIGHT:
      return { dx: 1, dy: 0 };
    default:
      return null;
  }
}

/**
 * The step a number-pad digit stands for where a game uses the pad as a
 * direction pad: 8, 2, 4 and 6 as the arrows, 7, 9, 1 and 3 the diagonals
 * between them. `null` for the pad's 5 and 0, and for any key that is not a
 * number-pad digit, the top row's digits among them.
 *
 * A game resolves this before it asks {@link digitOf}, which looks through
 * the keypad bit: all eight directions leave here together, so none is left
 * to be read as a digit as well.
 */
export function numpadDirection(button: number): { dx: number; dy: number } | null {
  if ((button & MOD_NUM_KEYPAD) === 0) return null;
  const digit = digitOf(button);
  if (digit === null || digit === 0 || digit === 5) return null;
  // The pad's rows read 7 8 9, 4 5 6, 1 2 3 from the top.
  return { dx: ((digit - 1) % 3) - 1, dy: 1 - Math.floor((digit - 1) / 3) };
}

/**
 * A cursor step on a hexagonal board held as a sheared grid, each row drawn
 * half a cell right of the row above it. `step` is the step the key names on
 * a square grid ({@link cursorDelta}, {@link numpadDirection}) and `y` the
 * cursor's row of `h`.
 *
 * Straight up and down do not exist on such a board, so Up and Down zigzag:
 * each takes the diagonal that keeps the cursor in the column it is drawn in.
 * The number pad's 7 and 3 are the two diagonals the shear turns into a plain
 * row step, and its 9 and 1 are the other two as they stand.
 */
export function shearedHexStep(
  step: { dx: number; dy: number },
  y: number,
  h: number,
): { dx: number; dy: number } {
  if (step.dx === 0 && step.dy === -1 && y > 0 && (y & 1) === 0)
    return { dx: 1, dy: -1 };
  if (step.dx === 0 && step.dy === 1 && y < h - 1 && (y & 1) === 1)
    return { dx: -1, dy: 1 };
  if (step.dx === step.dy) return { dx: 0, dy: step.dy };
  return step;
}

/** True iff `button` is one of the four cursor-direction keys. */
export function isCursorMove(button: number): boolean {
  return (
    button === CURSOR_UP ||
    button === CURSOR_DOWN ||
    button === CURSOR_LEFT ||
    button === CURSOR_RIGHT
  );
}

/**
 * Move a cursor on an axis-aligned `w × h` grid by a cursor-direction
 * button. Returns the new coordinates, or `null` when `button` is not a
 * cursor key or the move is a no-op against a clamped edge.
 *
 * Position-only by design: this never owns or mutates a game's `ui`.
 * {@link moveCursor} is the form that holds the cursor, reveals it and
 * reports whether anything changed. Custom traversal (obstacle-skipping,
 * lock modes, paint-while-traversing, rolling cursors) keeps using
 * `cursorDelta` or its own logic.
 *
 * With `wrap` false (default) the result is clamped to `[0, w) × [0, h)`;
 * with `wrap` true it wraps toroidally (so an edge move never no-ops).
 */
export function gridCursorMove(
  button: number,
  x: number,
  y: number,
  w: number,
  h: number,
  wrap = false,
): Point | null {
  const delta = cursorDelta(button);
  if (!delta) return null;
  let nx = x + delta.dx;
  let ny = y + delta.dy;
  if (wrap) {
    nx = ((nx % w) + w) % w;
    ny = ((ny % h) + h) % h;
  } else {
    nx = Math.max(0, Math.min(w - 1, nx));
    ny = Math.max(0, Math.min(h - 1, ny));
  }
  if (nx === x && ny === y) return null;
  return { x: nx, y: ny };
}

// --- the shared keyboard cursor --------------------------------------

/**
 * Where a game's keyboard cursor sits, and whether the player can see it.
 * One shape for the whole collection, held under `ui.cursor`.
 *
 * This is the **noun only**. What a game does while the cursor moves is its own
 * verb and stays in the game: Tents paints as it traverses, Boats drags a fill
 * along with it, Ascent remembers whether a mouse or the keyboard revealed it.
 * A genuinely different traversal — Palisade's and Separate's half-cell
 * coordinates, a lock mode, obstacle-skipping — likewise stays put; those keep
 * their own movement and share only the shape.
 */
export interface GridCursor {
  x: number;
  y: number;
  visible: boolean;
}

/** A cursor parked at `(x, y)`, hidden until the player asks for it. */
export function newCursor(x = 0, y = 0, visible = false): GridCursor {
  return { x, y, visible };
}

/**
 * Move `cursor` by one cursor-direction key on an axis-aligned `w × h` grid,
 * revealing it in the same press, and report whether anything changed.
 *
 * One press both reveals and moves, everywhere, so a keyboard player never
 * spends a keypress on the reveal (`engine-input`, "One arrow press reveals the
 * cursor and moves it"). `wrap` moves toroidally instead of clamping, so an edge
 * press never no-ops.
 *
 * Returns `false` for a non-cursor button, and for a clamped edge press on an
 * already-visible cursor — the caller's cue to return `null` rather than a
 * `UI_UPDATE` for a press that did nothing.
 */
export function moveCursor(
  cursor: GridCursor,
  button: number,
  w: number,
  h: number,
  wrap = false,
): boolean {
  const moved = gridCursorMove(button, cursor.x, cursor.y, w, h, wrap);
  if (!moved) return isCursorMove(button) ? showCursor(cursor) : false;
  cursor.x = moved.x;
  cursor.y = moved.y;
  cursor.visible = true;
  return true;
}

/** Reveal `cursor` where it already is. True iff it was hidden. */
export function showCursor(cursor: GridCursor): boolean {
  if (cursor.visible) return false;
  cursor.visible = true;
  return true;
}

/** Hide `cursor` — a pointer press took over. True iff it was visible. */
export function hideCursor(cursor: GridCursor): boolean {
  if (!cursor.visible) return false;
  cursor.visible = false;
  return true;
}

/**
 * **A press held until its release**: what began it, where, where it is now,
 * and whether it has left its press. The engine's press/drag/release
 * primitive: a gesture is written as what its press claims ({@link GridDrag.of})
 * and what its release makes, and the tracking is here.
 *
 * **The coordinate space is the game's**: grid cells, half-grid points or
 * pixels, both ends in the same one. How the two ends are read is the game's
 * too (snapped to an axis, a rectangle between them, a direction), and what
 * only one gesture keeps goes in {@link GridDrag.of}.
 *
 * **A class rather than an interface**, which is the one place this diverges
 * from `GridCursor`, and the reason is the midend. Nothing outside a game reads
 * a cursor, but a drag has to be *cancelable by the engine* when the board
 * changes under it — and the engine finds one by `instanceof` on the `Ui`'s own
 * values. Recognizing it by its field names instead would be a scan keyed on a
 * name, which is the failure this collection has hit most often. A game joins by
 * **having** one; there is nothing to declare and nothing to forget. A drag the
 * engine ended is still in its field, so a game reads one through
 * {@link liveDrag}.
 */
export class GridDrag<T = undefined> {
  /** Whether a drag is in progress. */
  live = false;
  /** The press that began it: `LEFT_BUTTON` or `RIGHT_BUTTON`, or for a drag
   * a key began, `CURSOR_SELECT` or `CURSOR_SELECT2`. */
  button = LEFT_BUTTON;
  /** Where the drag started. Meaningless while `live` is false. */
  sx = -1;
  sy = -1;
  /** Where the pointer is now, in the same space as the anchor. */
  ex = -1;
  ey = -1;
  /** Whether the drag has left its press. It stays set, so a drag that comes
   * back to its anchor is still a drag and its release no click. */
  dragged = false;

  /** What the press claimed, and whatever else this gesture alone keeps. */
  readonly of: T;

  constructor(of: T) {
    this.of = of;
  }

  /** Whether the right button began it, or the key that stands for it. */
  get secondary(): boolean {
    return this.button === RIGHT_BUTTON || this.button === CURSOR_SELECT2;
  }

  /** Whether Enter or Space began it, and not a pointer. */
  get keyboard(): boolean {
    return this.button === CURSOR_SELECT || this.button === CURSOR_SELECT2;
  }
}

/** A drag that is not running. */
export function newDrag(): GridDrag {
  return new GridDrag(undefined);
}

/** Begin a drag at `(x, y)` with `button`: both ends start there. */
export function startDrag(
  drag: GridDrag<unknown>,
  x: number,
  y: number,
  button = LEFT_BUTTON,
): void {
  drag.live = true;
  drag.dragged = false;
  drag.button = button;
  drag.sx = drag.ex = x;
  drag.sy = drag.ey = y;
}

/** A drag begun at `at` with `button`, whose press claimed `of`. */
export function beginDrag<T>(of: T, at: Point, button: number): GridDrag<T> {
  const drag = new GridDrag(of);
  startDrag(drag, at.x, at.y, button);
  return drag;
}

/** `drag` while it runs; `null` where there is none or it has ended. */
export function liveDrag<T>(drag: GridDrag<T> | null = null): GridDrag<T> | null {
  return drag?.live === true ? drag : null;
}

/**
 * Move a live drag's near end to `(x, y)`, and report whether that moved it:
 * the predicate that suppresses a repaint for a drag event landing where the
 * last one did. `false` for a drag that is not running, so a stray move event
 * cannot start one.
 */
export function moveDrag(drag: GridDrag<unknown>, x: number, y: number): boolean {
  if (!drag.live || (drag.ex === x && drag.ey === y)) return false;
  drag.ex = x;
  drag.ey = y;
  return true;
}

/**
 * Whether `drag` has left its press, `(x, y)` being further than `slop` from
 * its anchor now or a point before it having been. It moves neither end: an
 * end is part of the `Ui`, and storing one makes the event a `Ui` change.
 *
 * A gesture that reads "left" from something else (the square under the
 * pointer) sets {@link GridDrag.dragged} itself.
 */
export function dragLeft(
  drag: GridDrag<unknown>,
  x: number,
  y: number,
  slop = 0,
): boolean {
  if (drag.live && Math.hypot(x - drag.sx, y - drag.sy) > slop) drag.dragged = true;
  return drag.dragged;
}

/** End the drag. True iff one was running — the caller's cue that there is
 * something to commit, or something to repaint. */
export function endDrag(drag: GridDrag<unknown>): boolean {
  if (!drag.live) return false;
  drag.live = false;
  return true;
}

/** A part of a `Ui` kept together under one field, whose own drags
 * {@link cancelDrags} ends as it does the `Ui`'s. */
export class UiSlot {}

/**
 * End every {@link GridDrag} a `Ui` carries, and report how many were running.
 *
 * This is how the midend cancels a drag the board changed under: a game joins
 * by **having** a `GridDrag`, never by declaring that it does, which is the
 * collection's enrollment rule. Finding one by `instanceof` rather than by its
 * field names is the whole reason `GridDrag` is a class — a scan keyed on names
 * is the failure this repo has hit most often, and it would fail *silently*,
 * reporting that there was nothing to cancel.
 *
 * Only the `Ui`'s own enumerable values are looked at, and those of a
 * {@link UiSlot} among them. A drag nested inside any other object is not
 * found, which is deliberate: a deep walk would be a contract nobody asked
 * for over data the engine does not own.
 *
 * A game need not have a `Ui` at all — `newUi` is optional, for a game with
 * genuinely nothing to remember — so anything that is not an object is simply
 * nothing to cancel.
 */
export function cancelDrags(ui: unknown): number {
  if (typeof ui !== "object" || ui === null) return 0;
  let ended = 0;
  for (const value of Object.values(ui)) {
    if (value instanceof GridDrag) {
      if (endDrag(value)) ended++;
    } else if (value instanceof UiSlot) ended += cancelDrags(value);
  }
  return ended;
}
