/** What a board of lamps (`play.lamps`) keeps in the `Ui`. */

import { modeSlot } from "../slot.ts";

interface LampsUi {
  /** The first of two lamps to join, -1 for none. */
  picked: number;
  /** Why the last two lamps pressed made no note, for the status line; empty
   * for none. */
  said: string;
  /** The lamp that says already what they would have, -1 for none. */
  saidBy: number;
}

export const lampsUi = modeSlot<LampsUi>("lamps");
