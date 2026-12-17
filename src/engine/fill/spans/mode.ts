/** A board of islands and the lines spanning them (`play.spans`). */

import { newCursor } from "../../input/pointer.ts";
import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { applyMove } from "../notes.ts";
import type { FillDrawState } from "../render.ts";
import { revealSpan } from "./answer.ts";
import { spansRender } from "./draw.ts";
import { spansHint } from "./hint.ts";
import { spansInput } from "./input.ts";
import { spansOf } from "./spans.ts";
import { spansPrefs, spansUi } from "./ui.ts";

export const spans: FillMode = {
  name: "spans",
  claims: (module) => module.play.spans !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const { play } = module;
    const input = spansInput<C, FillDrawState>(module, play, (b, edit) =>
      applyMove(module, b, edit),
    );
    return {
      render: cx.decorate(spansRender(module, play, input.previewed)),
      inputs: { interpretMove: input.interpretMove },
      prefs: spansPrefs(play),
      start(ui, b) {
        spansUi.put(ui, { drag: null, satisfied: true, possible: false });
        // The cursor walks the islands, from the first.
        const first = spansOf(module, b).clue.findIndex((k) => k >= 0);
        ui.cursor = newCursor(first % b.w, Math.floor(first / b.w));
        withoutDrag(ui);
      },
      gesture: (b, _ui, ds, move) => input.gesture(b, ds, editOf(id, move)),
      hint: spansHint(module, (b, edit) => applyMove(module, b, edit)),
      revealOne: (b, solved) => revealSpan(module, b, solved),
    };
  },
};
