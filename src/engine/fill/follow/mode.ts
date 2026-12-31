/** A board of linked chains (`play.follow`). */

import { newCursor } from "../../input/pointer.ts";
import type { BornModule } from "../game.ts";
import type { ModeBoard } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { type Claimed, hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { followRender, followText } from "./draw.ts";
import { followHint } from "./hint.ts";
import { followInput, followUi } from "./input.ts";

export const follow: FillMode<Claimed<BornModule, "follow">> = {
  name: "follow",
  claims: (module) => hasModeKey("follow", module),
  ladderHint: followHint,
  build(cx): ModeBoard {
    const { id, module } = cx;
    const input = followInput<FillDrawState>(module);
    return {
      render: followRender(module, input),
      inputs: { interpretMove: input.interpretMove },
      textCopy: (b) => followText(module, b),
      start(ui) {
        if (module.answerSort === "edge") ui.cursor = newCursor(1, 1);
        followUi.put(ui, { drag: null });
        withoutDrag(ui);
      },
      gesture: (b, _ui, ds, move) => input.gesture(b, ds, editOf(id, move)),
    };
  },
};
