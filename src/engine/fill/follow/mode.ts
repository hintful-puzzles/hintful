/** A board of linked chains (`play.follow`). */

import { newCursor } from "../../input/pointer.ts";
import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import type { FillDrawState } from "../render.ts";
import { followRender } from "./draw.ts";
import { followInput, followUi } from "./input.ts";

export const follow: FillMode = {
  name: "follow",
  claims: (module) => module.play.follow !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const input = followInput<C, FillDrawState>(module);
    return {
      render: cx.decorate(followRender(module, input)),
      inputs: { interpretMove: input.interpretMove },
      start(ui) {
        if (module.answerSort === "edge") ui.cursor = newCursor(1, 1);
        followUi.put(ui, { drag: null });
        withoutDrag(ui);
      },
      gesture: (b, _ui, ds, move) => input.gesture(b, ds, editOf(id, move)),
    };
  },
};
