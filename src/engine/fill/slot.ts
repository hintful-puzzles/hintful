/**
 * A fill mode's part of the `Ui`: one field under the mode's key, of the mode's
 * own type. `FillUi` declares none of them, so the only way to one is through
 * the slot its mode exports, and no mode reads or writes another's by name.
 */

import { UiSlot } from "../input/pointer.ts";
import type { FillUi } from "./play.ts";

export interface ModeSlot<T extends object> {
  /** Puts `state` in `ui`, as the mode's `start` does, and returns it. */
  put(ui: FillUi, state: T): T;
  /** What the mode keeps in `ui`. Throws on a `Ui` the mode never started. */
  of(ui: FillUi): T;
}

export function modeSlot<T extends object>(key: string): ModeSlot<T> {
  const slots = (ui: FillUi) => ui as unknown as Record<string, T | undefined>;
  return {
    put(ui, state) {
      const slot = Object.assign(new UiSlot(), state);
      slots(ui)[key] = slot;
      return slot;
    },
    of(ui) {
      const slot = slots(ui)[key];
      if (slot === undefined) throw new Error(`fill ${key}: no Ui for it`);
      return slot;
    },
  };
}
