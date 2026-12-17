/** What a board whose lines are drawn keeps in the `Ui` beside the stroke,
 * which is the line drag's own field, and the preference for it. */

import type { GamePref } from "../../contract/game.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";

export const traceUi = modeSlot<{
  /** Whether the player has the board's squares drawn as dots
   * (`FillPlay.lattice`). */
  lattice: boolean;
}>("trace");

export function tracePrefs(play: FillPlay): GamePref<FillUi>[] {
  const lattice = play.trace?.lattice;
  if (lattice === undefined) return [];
  return [
    {
      kw: lattice.kw,
      name: lattice.name,
      type: "choices",
      choices: [...lattice.choices],
      get: (ui) => (traceUi.of(ui).lattice ? 1 : 0),
      set: (ui, v) => {
        traceUi.of(ui).lattice = v === 1;
      },
    },
  ];
}
