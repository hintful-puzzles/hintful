/** A board of rubber bands (`play.bands`). */

import { newCursor } from "../../input/pointer.ts";
import { sizeIn } from "../clues.ts";
import type { FillMode, ModeBoard, ModeContext } from "../mode.ts";
import { editOf, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import type { FillDrawState } from "../render.ts";
import { closedBands, colorsOf, revealLine, spaceOfBands } from "./bands.ts";
import { bandsRender } from "./draw.ts";
import { bandsHint, judgedByPaint } from "./hint.ts";
import { bandsInput } from "./input.ts";
import { bandsUi } from "./ui.ts";

export const bands: FillMode = {
  name: "bands",
  claims: (module) => hasModeKey("bands", module),
  ladderHint: bandsHint,
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const count = module.play.bands?.count;
    if (count === undefined) throw new Error("play: no board of rubber bands");
    const input = bandsInput<FillDrawState>();
    return {
      render: bandsRender(module),
      inputs: {
        targetVerbs: input.targetVerbs,
        interpretMove: input.interpretMove,
        statusParts: (b) => [
          `Bands: ${closedBands(spaceOfBands(b), colorsOf(b)).length}/${sizeIn(b.dealt, count)}`,
        ],
      },
      start(ui) {
        withoutDrag(ui);
        ui.cursor = newCursor(0, 0);
        ui.cursorFromKeyboard = false;
        bandsUi.put(ui, { drag: null });
      },
      changed(ui) {
        bandsUi.of(ui).drag = null;
      },
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
      hint: judgedByPaint(module, cx.ladderHint),
      revealOne: (b, solved) => revealLine(b, solved),
      noTextCopy: true,
      countsNumbers: () => false,
    };
  },
};
