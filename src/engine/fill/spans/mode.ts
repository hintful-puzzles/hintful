/** A board of islands and the lines spanning them (`play.spans`). */

import { newCursor } from "../../input/pointer.ts";
import type { BornModule } from "../game.ts";
import type { ModeBoard } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { type Claimed, hasModeKey } from "../mode-keys.ts";
import { applyMove } from "../notes.ts";
import type { FillDrawState } from "../render.ts";
import { revealSpan } from "./answer.ts";
import { spansRender, spansText } from "./draw.ts";
import { spansHint } from "./hint.ts";
import { spansInput } from "./input.ts";
import { spansOf } from "./spans.ts";
import { spansPrefs, spansUi } from "./ui.ts";

export const spans: FillMode<Claimed<BornModule, "spans">> = {
  name: "spans",
  claims: (module) => hasModeKey("spans", module),
  build(cx): ModeBoard {
    const { id, module } = cx;
    const { play } = module;
    const input = spansInput<FillDrawState>(module, play, (b, edit) =>
      applyMove(module, b, edit),
    );
    return {
      render: spansRender(module, play, input.previewed),
      inputs: { interpretMove: input.interpretMove },
      prefs: spansPrefs(play),
      textCopy: (b) => spansText(module, b),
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
