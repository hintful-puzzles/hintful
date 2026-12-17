/** What a board whose cells are parts keeps in the `Ui`, and the preferences
 * for it. */

import type { GamePref } from "../../contract/game.ts";
import type { FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";

export interface PartsUi {
  /** The square the cursor walks and the triangle of it on the side it last
   * moved toward, which name the selected part; `null`, or naming another part
   * than the cursor's, until an arrow or a press sets it. */
  square: { x: number; y: number; toward: number } | null;
  /** Whether each part's number is shown at its label point. */
  partNumbers: boolean;
  /** Whether the notes are drawn as large dots. */
  largeNotes: boolean;
}

export const partsUi = modeSlot<PartsUi>("parts");

// Upstream map.c's, by its keys.
export const partsPrefs: readonly GamePref<FillUi>[] = [
  {
    kw: "show-numbers",
    name: "Number regions",
    type: "boolean",
    get: (ui) => partsUi.of(ui).partNumbers,
    set: (ui, v) => {
      partsUi.of(ui).partNumbers = v;
    },
  },
  {
    kw: "stipple-style",
    name: "Display style for stipple marks",
    type: "choices",
    choices: ["Small", "Large"],
    get: (ui) => (partsUi.of(ui).largeNotes ? 1 : 0),
    set: (ui, v) => {
      partsUi.of(ui).largeNotes = v === 1;
    },
  },
];
