/**
 * What a hint step asks the player to do, as the pointer does it.
 *
 * A hint teaches the player to make its move themselves, so every step must be
 * one a pointer can make on its own: a finger and a mouse are one input here
 * (two buttons, clicks and drags, no key held), and the on-screen keys are part
 * of it. The midend never applies a hint step's move. It asks for the step's
 * gesture (`hintGesture` in `target-verb.ts`: the hint's own, or clicks on its
 * targets through the game's verbs) and plays it through the game's own
 * `interpretMove`, exactly as the frontend delivers a tap or a drag, and the
 * game's `hint.keepTrack` judges what that made. A step no gesture makes cannot
 * be played, so it cannot pass a walk of the hint.
 *
 * Keys the keyboard alone would press are not gestures: a gesture may press
 * only a key the game's keypad offers, or the app's mark-all control.
 */

import type { GestureButton, Point, PointerAction } from "../contract/types.ts";
import { MARK_ALL_BUTTON } from "./pointer.ts";

export type { GestureButton, PointerAction };

/** A tap (or, with `secondary`, a long press) at `at`. */
export function click(at: Point, button: GestureButton = "primary"): PointerAction {
  return { kind: "click", button, at };
}

/** A drag from `from` to `to`, by way of `through`. */
export function drag(
  from: Point,
  to: Point,
  options: { button?: GestureButton; through?: readonly Point[] } = {},
): PointerAction {
  return {
    kind: "drag",
    button: options.button ?? "primary",
    from,
    through: options.through,
    to,
  };
}

/** An on-screen key. */
export function key(code: number): PointerAction {
  return { kind: "key", code };
}

/** A press of the mark-all control. */
export const markAllPress: PointerAction = { kind: "key", code: MARK_ALL_BUTTON };
