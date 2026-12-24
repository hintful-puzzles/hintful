/** What a board on a tiling keeps in the `Ui`, and the preferences for it. */

import type { GamePref } from "../../contract/game.ts";
import type { DotCursor } from "../../input/dot-cursor.ts";
import type { FillPlay, FillUi } from "../play.ts";
import { modeSlot } from "../slot.ts";
import type { NoteDrag } from "./notes.ts";

interface TilingUi {
  /** The dot and edge the keyboard is at, shown while `cursor.visible`. */
  dotCursor: DotCursor;
  /** How many edges the board has: a target past them is a face. */
  edges: number;
  /** Whether a press has parked that cursor on an edge its dot may not be on,
   * which the next arrow key puts right. */
  parked: boolean;
  /** The drawn edge the pointer rests on, whose run of lines is lit, or `-1`. */
  hoverEdge: number;
  /** On a board that takes notes (`FillPlay.noted`), the press in notes mode
   * until its release, `null` where none is. */
  noteDrag: NoteDrag | null;
  /** Whether the ruled-out edges are drawn (`FillPlay.ruledOut`). */
  ruledOutShown: boolean;
  /** The automatic follow (`FillPlay.autoFollow`), by its choice: 0 is off. */
  autoFollow: number;
  /** Whether settled edges are crossed for the player (`FillPlay.autoRuleOut`). */
  autoRuleOut: boolean;
}

export const tilingUi = modeSlot<TilingUi>("tiling");

export function tilingPrefs(play: FillPlay): GamePref<FillUi>[] {
  const { ruledOut, autoFollow, autoRuleOut } = play.tiling ?? {};
  const prefs: GamePref<FillUi>[] = [];
  if (ruledOut !== undefined)
    prefs.push({
      ...ruledOut,
      type: "boolean",
      get: (ui) => tilingUi.of(ui).ruledOutShown,
      set: (ui, v) => {
        tilingUi.of(ui).ruledOutShown = v;
      },
    });
  if (autoFollow !== undefined)
    prefs.push({
      kw: autoFollow.kw,
      name: autoFollow.name,
      type: "choices",
      choices: [...autoFollow.choices],
      get: (ui) => tilingUi.of(ui).autoFollow,
      set: (ui, v) => {
        tilingUi.of(ui).autoFollow = v;
      },
    });
  if (autoRuleOut !== undefined)
    prefs.push({
      kw: autoRuleOut.kw,
      name: autoRuleOut.name,
      type: "boolean",
      get: (ui) => tilingUi.of(ui).autoRuleOut,
      set: (ui, v) => {
        tilingUi.of(ui).autoRuleOut = v;
      },
    });
  return prefs;
}
