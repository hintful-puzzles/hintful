/** A board of hubs (`play.hubs`). */

import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import type { FillDrawState } from "../render.ts";
import { hubsRender } from "./draw.ts";
import { hubsInput } from "./input.ts";
import { hubsPrefs, hubsUi } from "./ui.ts";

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
      prefs: hubsPrefs(play),
      start(ui) {
        hubsUi.put(ui, { drag: null, satisfied: true });
        withoutDrag(ui);
      },
      changed(ui) {
        hubsUi.of(ui).drag = null;
      },
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
    };
  },
};
