/** A board on a tiling (`deal.tiling`). */

import { newCursor } from "../../input/pointer.ts";
import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import {
  editOf,
  type FillMode,
  numberedAtCells,
  numberedAtFaces,
  withoutDrag,
} from "../mode.ts";
import type { FillDrawState } from "../render.ts";
import { tilingRender } from "./draw.ts";
import { tilingHint } from "./hint.ts";
import { tilingInput } from "./input.ts";
import { tilingPrefs, tilingUi } from "./ui.ts";

export const tiling: FillMode = {
  name: "tiling",
  claims: (module) => module.deal.tiling !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const { play, deal } = module;
    const input = tilingInput<C, FillDrawState>(module);
    // A tiling's corners and pairs are notes of its own.
    const hint = play.tiling?.reasoning === undefined ? null : tilingHint(module);
    const tracked = hint ?? cx.ladderHint;
    return {
      render: cx.decorate(tilingRender(module, play)),
      prefs: tilingPrefs(play),
      inputs: {
        targetVerbs: input.targetVerbs,
        interpretMove: input.interpretMove,
        hover: input.hover,
      },
      start(ui, b) {
        if (module.answerSort === "edge") {
          ui.cursor = newCursor(1, 1);
          withoutDrag(ui);
        }
        input.start(ui, b);
      },
      changed(ui) {
        // A note's press or pin was aimed on the board that was replaced.
        if (play.tiling?.noted === undefined) return;
        ui.pin = null;
        tilingUi.of(ui).noteDrag = null;
      },
      gesture: (b, ui, ds, move, step) =>
        input.gesture(b, ui, ds, editOf(id, move), step, tracked.keepTrack),
      ...(hint === null ? {} : { hint }),
      // Its numbers are at its faces, which its own renderer counts.
      countsNumbers: (numbered) =>
        numberedAtCells(module, numbered) || numberedAtFaces(deal),
    };
  },
};
