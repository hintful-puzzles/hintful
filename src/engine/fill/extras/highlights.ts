/**
 * The washes the player switches on and off (`play.highlights`), each over the
 * squares its test holds at (`FillModule.highlighted`): where the player is
 * going, a mistake in the making, or a piece drawn quieter. The first that
 * holds at a square paints it.
 */

import { ERROR_WASH, fadedPiece, GOAL_WASH } from "../../color/palette.ts";
import type { GamePref } from "../../contract/game.ts";
import { spaceOf } from "../board.ts";
import { type CellWash, extraSlot, type FillExtra } from "../extra.ts";
import type { FillHighlight, FillPlay, FillUi } from "../play.ts";

/** Whether the player has each shown, in the order declared. */
export const highlightsUi = extraSlot<{ shown: boolean[] }>("highlights");

const WASHES: Readonly<Record<FillHighlight["paint"], CellWash>> = {
  goal: { color: () => GOAL_WASH },
  error: { color: () => ERROR_WASH },
  faded: { color: fadedPiece, faded: true },
};

const declared = (play: FillPlay): readonly FillHighlight[] => play.highlights ?? [];

export const highlights: FillExtra = {
  has: (play) => play.highlights !== undefined,
  start: (ui, play) => {
    highlightsUi.put(ui, { shown: declared(play).map((h) => h.on) });
  },
  prefs: (play) =>
    declared(play).map(
      ({ pref, on }, k): GamePref<FillUi> => ({
        ...pref,
        type: "boolean",
        get: (ui) => highlightsUi.peek(ui).shown?.[k] ?? on,
        set: (ui, v) => {
          highlightsUi.of(ui).shown[k] = v;
        },
      }),
    ),
  colors: (play) => ({ washes: declared(play).map(({ paint }) => WASHES[paint]) }),
  drawn({ module, play }) {
    const { highlighted } = module;
    if (highlighted === undefined) return {};
    return {
      lit(b, ui, lay) {
        const { shown } = highlightsUi.peek(ui);
        const on = declared(play).flatMap((h, k) => ((shown?.[k] ?? h.on) ? [k] : []));
        if (on.length === 0) return;
        const sp = spaceOf(module, b);
        for (const c of sp.cells) {
          const k = on.find((k) => highlighted[k](b.values, sp, b.dealt, c));
          if (k !== undefined) lay(c, k);
        }
      },
    };
  },
};
