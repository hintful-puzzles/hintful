/** The preferences of a board numbered along one path, upstream ascent.c's, by
 * its keys. */

import type { GamePref } from "../../contract/game.ts";
import type { FillUi } from "../play.ts";
import { sequenceUiOf } from "./selection.ts";

export const sequencePrefs: readonly GamePref<FillUi>[] = [
  {
    kw: "numpad",
    name: "Numpad inputs",
    type: "choices",
    choices: ["Enter numbers", "Move cursor"],
    get: (ui) => (sequenceUiOf(ui).padMoves ? 1 : 0),
    set: (ui, v) => {
      sequenceUiOf(ui).padMoves = v === 1;
    },
  },
  {
    kw: "auto-advance-runs",
    name: "Skip past already-placed numbers when advancing",
    type: "boolean",
    get: (ui) => sequenceUiOf(ui).skipRuns,
    set: (ui, v) => {
      sequenceUiOf(ui).skipRuns = v;
    },
  },
];
