/** What a board whose lines are drawn keeps in the `Ui`, and the preference
 * for it. */

import type { GamePref } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { OwnDrawing } from "../extra.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";
import type { LineDrag } from "./line-drawing.ts";

export interface TraceUi {
  /** The line being drawn, `null` where none is. */
  stroke: LineDrag | null;
  /** Where squares are marked: the square the right button was pressed on and
   * where, until a drag or its release; `null` where none is. */
  marking: { readonly square: number; readonly at: Point } | null;
  /** Whether the player has the board's squares drawn as dots
   * (`FillPlay.lattice`). */
  lattice: boolean;
}

export const traceUi = modeSlot<TraceUi>("trace");

/** What it keeps before anything is drawn. */
export const newTraceUi = (): TraceUi => ({
  stroke: null,
  marking: null,
  lattice: false,
});

/** What the mode draws of its own: the line under the pointer, and the
 * lattice where the player has it so. */
export const traceDrawing = (play: FillPlay): OwnDrawing => ({
  drawn: [
    {
      stroking: (ui) => traceUi.of(ui).stroke !== null,
      ...(play.trace?.lattice === undefined
        ? {}
        : { latticed: (ui: FillUi) => traceUi.of(ui).lattice }),
    },
  ],
});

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
