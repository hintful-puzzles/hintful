/** A board of hubs (`play.hubs`). */

import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { hubsRender, hubsText } from "./draw.ts";
import { hubsInput } from "./input.ts";
import { hubsPrefs, hubsUi } from "./ui.ts";

export const hubs: FillMode = {
  name: "hubs",
  claims: (module) => hasModeKey("hubs", module),
  ladderHint: { ringNoun: "spoke" },
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const { play } = module;
    const input = hubsInput<FillDrawState>(module, play);
    return {
      render: cx.decorate(hubsRender(module, play)),
      inputs: { targetVerbs: input.targetVerbs, interpretMove: input.interpretMove },
      prefs: hubsPrefs(play),
      textCopy: (b) => hubsText(module, b),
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
