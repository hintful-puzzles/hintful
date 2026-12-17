/** What a board of turned pieces keeps in the `Ui`, and the preference for it. */

import type { GamePref } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";
import type { TurnedView } from "./turning.ts";

interface TurningUi {
  /** The player's view of the board. */
  view: TurnedView;
  /** Whether the next press lights the wires from where it lands (the Source
   * key). */
  placingSource: boolean;
  /** The drag in the margin of a board that wraps, scrolling it: where it
   * started, and the origin then. */
  scroll: {
    readonly at: Point;
    readonly origin: TurnedView["origin"];
  } | null;
}

export const turningUi = modeSlot<TurningUi>("turning");

export const turnedView = (ui: FillUi): TurnedView => turningUi.of(ui).view;

export function turningPrefs(play: FillPlay): GamePref<FillUi>[] {
  const loops = play.turns?.loops;
  if (loops === undefined) return [];
  return [
    // Whether a loop through squares not yet locked shows.
    {
      kw: loops.kw,
      name: loops.name,
      type: "boolean",
      get: (ui) => turnedView(ui).loops,
      set: (ui, v) => {
        turningUi.of(ui).view = { ...turnedView(ui), loops: v };
      },
    },
  ];
}
