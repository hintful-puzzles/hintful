/** A board of buttons, clicked and dragged: the board no other mode claims. */

import { newCursor } from "../../input/pointer.ts";
import type { Clues } from "../board.ts";
import { buttonGesture } from "../button-gesture.ts";
import { type FillInput, fillInput } from "../buttons.ts";
import { aimedKind } from "../game-id.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { type FillDrawState, type FillRender, fillRender } from "../render.ts";

export const buttons: FillMode = {
  name: "buttons",
  claims: () => true,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const { play } = module;
    const render: FillRender<C> = cx.decorate(
      fillRender(module, cx.look, (b, ui) => input.previewed(b, ui)),
    );
    const input: FillInput<C, FillDrawState> = fillInput(
      module,
      play,
      render.origin,
      render.gap,
    );
    return {
      render,
      inputs: { targetVerbs: input.targetVerbs, interpretMove: input.interpretMove },
      start(ui) {
        if (module.answerSort !== "edge") return;
        // On the edges the cursor is on the half grid (`edge-target.ts`), and
        // starts in the first square's middle; a drag is the target verbs'
        // sweep, so no drag of buttons is kept.
        ui.cursor = newCursor(1, 1);
        withoutDrag(ui);
        if (play.claims !== undefined) ui.claim = null;
        if (aimedKind(module) !== null) ui.aim = null;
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
