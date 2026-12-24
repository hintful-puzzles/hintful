/** What a board of rubber bands (`play.bands`) keeps in the `Ui`. */

import type { GridDrag } from "../../input/pointer.ts";
import { modeSlot } from "../slot.ts";

/** A press on a line, and what its drag has gone along since. */
export interface BandsPress {
  readonly from: number;
  /** The lines traced after it, in order. */
  readonly traced: number[];
  /** Each line's stretches the pointer has passed along (`tracedAt`). */
  readonly passes: Uint8Array;
  /** The line under the pointer, -1 for none. */
  over: number;
}

interface BandsUi {
  /** The color a click paints, from 1. */
  color: number;
  /** The drag from a line; `null` where none is under way. */
  drag: GridDrag<BandsPress> | null;
}

export const bandsUi = modeSlot<BandsUi>("bands");
