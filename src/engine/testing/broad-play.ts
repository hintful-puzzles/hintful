/**
 * A broad slice of one game's real input, played through a `Midend`: what a
 * guard over saved games plays before it saves.
 *
 * Dev/test-only; never imported by production code.
 */

import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  MARK_ALL_BUTTON,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import type { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import type { AnyGame } from "./enrollment.ts";
import { GESTURE_KINDS, randomGesture } from "./input-probe.ts";

export type AnyMidend = Midend<unknown, unknown, unknown, unknown, unknown>;

/**
 * Drive a broad, *real* slice of this game's input.
 *
 * Deliberately not a hand-written move list: the defect this guards against is
 * a move type the game's own input can emit but its `executeMove` does not
 * handle, and a hand-written list only ever contains moves somebody remembered.
 * The pointer sweep is the touch guard's — a coarse grid misses Untangle's
 * vertices — and the key presses reach the paths pointer input cannot
 * (mark-all, cursor movement, the on-screen keypad's own buttons). The sweep's
 * presses never release or move, so a game that moves only on a release or a
 * drag (Bridges, Path, Untangle) logs nothing from them: the seeded gestures
 * after it click, drag and walk the cursor as a player does.
 */
export function broadPlay(
  m: AnyMidend,
  game: AnyGame,
  params: unknown,
  id: string,
): void {
  // Blind input reaches no move of a game whose every move is a whole
  // action (a peg's jump, a block slid to a free place, a word), and a hinted
  // move is one the save must replay as much as a typed one.
  for (let n = 0; n < HINTS; n++) {
    if (m.hint() !== null || m.executeHint() !== null) break;
    m.timer(60);
  }

  const size = game.computeSize(params, game.preferredTileSize);
  const step = Math.max(6, Math.floor(Math.min(size.w, size.h) / 6));

  for (const button of [LEFT_BUTTON, RIGHT_BUTTON]) {
    for (let x = 2; x < size.w; x += step) {
      for (let y = 2; y < size.h; y += step) m.processInput(x, y, button);
    }
  }

  // Keyboard: cursor movement, select, then this game's own keypad buttons —
  // the digits/letters a player types — and mark-all where it is offered.
  const keys: number[] = [
    CURSOR_RIGHT,
    CURSOR_DOWN,
    CURSOR_SELECT,
    CURSOR_LEFT,
    CURSOR_UP,
  ];
  if (game.markAll) keys.push(MARK_ALL_BUTTON, MARK_ALL_BUTTON); // fill, then strike
  for (const k of game.input?.requestKeys?.(params) ?? []) keys.push(k.button);
  for (const button of keys) m.processInput(0, 0, button);

  const rs = randomNew(`save-gestures-${id}`);
  for (let n = 0; n < GESTURES; n++)
    randomGesture(m, size, rs, GESTURE_KINDS[n % GESTURE_KINDS.length]);
}

/** Gestures played after the sweep, thirty of each kind. */
const GESTURES = 90;

/** Hinted moves played before the input. */
const HINTS = 3;
