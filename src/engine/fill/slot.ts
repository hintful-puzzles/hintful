/** A fill mode's part of the `Ui` (`input/ui-slot.ts`), under the mode's key. */

import { type SlotOf, uiSlot } from "../input/ui-slot.ts";
import type { FillUi } from "./play.ts";

export type ModeSlot<T extends object> = SlotOf<FillUi, T>;

export const modeSlot = <T extends object>(key: string): ModeSlot<T> =>
  uiSlot<FillUi, T>("fill", key);
