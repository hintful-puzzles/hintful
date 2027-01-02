/** A board on a tiling (`deal.tiling`). */

import { newCursor } from "../../input/pointer.ts";
import type { BornModule } from "../game.ts";
import type { ModeBoard } from "../mode.ts";
import {
  editOf,
  type FillMode,
  numberedAtCells,
  numberedAtFaces,
  withoutDrag,
} from "../mode.ts";
import { type Claimed, hasModeKey } from "../mode-keys.ts";
import { notesModeOf } from "../play.ts";
import type { FillDrawState } from "../render.ts";
import { tilingRender, tilingText } from "./draw.ts";
import { tilingHint } from "./hint.ts";
import { tilingInput } from "./input.ts";
import { tilingPrefs, tilingUi } from "./ui.ts";
import type { TilingWords } from "./words.ts";

type TilingModule = Claimed<BornModule, "tiling">;

/** Whether the board's hint reasons over notes, and so has the words. */
const reasons = (module: TilingModule): module is TilingModule & TilingWords =>
  module.play.tiling?.reasoning !== undefined;

export const tiling: FillMode<TilingModule> = {
  name: "tiling",
  claims: (module) => hasModeKey("tiling", module),
  // What the player's aids set beside a press (`aid.ts`) is not theirs to be
  // judged by.
  ladderHint: {
    byBoard: (_module, _before, _after, e, m) =>
      "aided" in m && (m.aided ?? []).some((v, i) => i % 2 === 0 && v === e),
  },
  build(cx): ModeBoard {
    const { id, module } = cx;
    const { play, deal } = module;
    const input = tilingInput<FillDrawState>(module);
    // A tiling's corners and pairs are notes of its own.
    const hint = reasons(module) ? tilingHint(module) : null;
    const tracked = hint ?? cx.ladderHint;
    return {
      render: tilingRender(module, play),
      prefs: tilingPrefs(play),
      textCopy: (b) => tilingText(module, play, b),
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
        notesModeOf(ui).pin = null;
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
