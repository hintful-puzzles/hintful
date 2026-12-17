/** A board of hubs (`play.hubs`). */

import type { Clues } from "../board.ts";
import { hubsInput } from "../hubs-input.ts";
import { hubsRender } from "../hubs-render.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import type { FillDrawState } from "../render.ts";

export const hubs: FillMode = {
  name: "hubs",
  claims: (module) => module.play.hubs !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const { play } = module;
    const input = hubsInput<C, FillDrawState>(module, play);
    return {
      render: cx.decorate(hubsRender(module, play)),
      inputs: { targetVerbs: input.targetVerbs, interpretMove: input.interpretMove },
      start(ui) {
        ui.hubDrag = null;
        withoutDrag(ui);
      },
      changed(ui) {
        ui.hubDrag = null;
      },
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
    };
  },
};
