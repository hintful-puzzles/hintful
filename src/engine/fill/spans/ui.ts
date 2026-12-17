/** What a board of spans keeps in the `Ui`, and the preferences for it. */

import type { GamePref } from "../../contract/game.ts";
import { GridDrag } from "../../input/pointer.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";

/** A drag from an island: the island it began on, the line it aims along (`-1`
 * for none), and whether it limits the line rather than drawing it. A
 * `GridDrag`, so the engine ends it where the board changes under it. */
export class SpanDrag extends GridDrag {
  constructor(
    readonly from: number,
    readonly right: boolean,
  ) {
    super();
    this.live = true;
  }
  span = -1;
  /** Whether the pointer has left the island's square. */
  moved = false;
}

interface SpansUi {
  drag: SpanDrag | null;
  /** Whether an island whose lines are drawn is lifted. */
  satisfied: boolean;
  /** Whether where a line could go is shown. */
  possible: boolean;
}

export const spansUi = modeSlot<SpansUi>("spans");

export function spansPrefs(play: FillPlay): GamePref<FillUi>[] {
  const spans = play.spans;
  if (spans === undefined) return [];
  return [
    {
      kw: spans.satisfied.kw,
      name: spans.satisfied.name,
      type: "boolean",
      get: (ui) => spansUi.of(ui).satisfied,
      set: (ui, v) => {
        spansUi.of(ui).satisfied = v;
      },
    },
    {
      ...spans.possible,
      type: "boolean",
      get: (ui) => spansUi.of(ui).possible,
      set: (ui, v) => {
        spansUi.of(ui).possible = v;
      },
    },
  ];
}
