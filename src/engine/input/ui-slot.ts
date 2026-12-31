/**
 * One input's part of a `Ui`: a field under its own key, of its own type. The
 * `Ui`'s type declares none of them, so the only way to one is through the
 * slot its owner exports, and no input reads or writes another's by name.
 */

import { UiSlot } from "./pointer.ts";

export interface SlotOf<Ui extends object, T extends object> {
  /** Puts `state` in `ui`, and returns it. */
  put(ui: Ui, state: T): T;
  /** `ui`, with `state` put in it: what a `newUi` gives. */
  start(ui: Ui, state: T): Ui;
  /** What the owner keeps in `ui`. Throws on a `Ui` it never started. */
  of(ui: Ui): T;
  /** The same for what is drawn of it, with nothing in it on a `Ui` the owner
   * never started: a board may be played by another input. */
  peek(ui: Ui): Partial<T>;
}

/** The slot `key` of a `Ui`, which an error calls by its `family` as well. */
export function uiSlot<Ui extends object, T extends object>(
  family: string,
  key: string,
): SlotOf<Ui, T> {
  const slots = (ui: Ui) => ui as unknown as Record<string, T | undefined>;
  const put = (ui: Ui, state: T): T => {
    const slot = Object.assign(new UiSlot(), state);
    slots(ui)[key] = slot;
    return slot;
  };
  return {
    put,
    start(ui, state) {
      put(ui, state);
      return ui;
    },
    of(ui) {
      const slot = slots(ui)[key];
      if (slot === undefined) throw new Error(`${family} ${key}: no Ui for it`);
      return slot;
    },
    peek: (ui) => slots(ui)[key] ?? {},
  };
}
