/** A gesture's part of the `Ui` (`input/ui-slot.ts`), under the gesture's key. */

import { type SlotOf, uiSlot } from "../input/ui-slot.ts";
import type { PositionUi } from "./input.ts";

export const gestureSlot = <T extends object>(key: string): SlotOf<PositionUi, T> =>
  uiSlot<PositionUi, T>("position", key);
