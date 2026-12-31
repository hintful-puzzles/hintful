/** A board of buttons, clicked and dragged: the board no other mode claims. */

import { newCursor } from "../../input/pointer.ts";
import { aimUi } from "../aim-drag.ts";
import type { BornModule } from "../game.ts";
import { aimedKind } from "../game-id.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { firstMiddle } from "../off-squares.ts";
import { type FillDrawState, fillRender, type GridRender } from "../render.ts";
import { type FillInput, fillInput } from "./buttons.ts";
import { buttonGesture } from "./gesture.ts";

export const buttons: FillMode = {
  name: "buttons",
  claims: (_module): _module is BornModule => true,
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const { play } = module;
    const grid: GridRender = cx.decorate(
      fillRender(module, cx.look, (b, ui) => input.previewed(b, ui)),
    );
    const input: FillInput<FillDrawState> = fillInput(
      module,
      play,
      grid.origin,
      grid.gap,
    );
    return {
      render: grid,
      grid,
      inputs: { targetVerbs: input.targetVerbs, interpretMove: input.interpretMove },
      start(ui, b) {
        if (module.answerSort !== "edge") return;
        // On the edges the cursor is on the half grid (`edge-target.ts`), and
        // starts in the first square's middle; a drag is the target verbs'
        // sweep, so no drag of buttons is kept.
        const { x, y } = firstMiddle(module, b);
        ui.cursor = newCursor(x, y);
        withoutDrag(ui);
        if (aimedKind(module) !== null) aimUi.put(ui, { drag: null, rings: true });
      },
      gesture: (b, ui, ds, move, step) =>
        buttonGesture(
          module,
          cx.ladderHint,
          input,
          { b, ui, ds },
          editOf(id, move),
          step,
        ),
    };
  },
};
