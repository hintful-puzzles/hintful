/** What a board of hubs keeps in the `Ui`, and the preference for it. */

import type { GamePref } from "../../contract/game.ts";
import type { GridDrag } from "../../input/pointer.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";

interface HubsUi {
  /** The drag from a hub, in pixels, with the square it began on and the one
   * it aims at (`-1` for none); `null` where none is under way. */
  drag: GridDrag<{ readonly from: number; to: number }> | null;
  /** Whether a hub whose lines are drawn is lifted. */
  satisfied: boolean;
}

export const hubsUi = modeSlot<HubsUi>("hubs");

export const hubsPrefs = (play: FillPlay): GamePref<FillUi>[] =>
  play.hubs === undefined
    ? []
    : [
        {
          kw: play.hubs.satisfied.kw,
          name: play.hubs.satisfied.name,
          type: "boolean",
          get: (ui) => hubsUi.of(ui).satisfied,
          set: (ui, v) => {
            hubsUi.of(ui).satisfied = v;
          },
        },
      ];
