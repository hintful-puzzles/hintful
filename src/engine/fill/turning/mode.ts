/** A board of pieces the player turns and locks (`play.turns`). */

import { newCursor } from "../../input/pointer.ts";
import { revealTurn } from "../answer.ts";
import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import type { FillDrawState } from "../render.ts";
import { startView } from "../turning.ts";
import { turningHint } from "../turning-hint.ts";
import { type TurningInput, turningInput } from "../turning-input.ts";
import { turnAnimLength, turningRender } from "../turning-render.ts";

export const turning: FillMode = {
  name: "turning",
  claims: (module) => module.play.turns !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    const input: TurningInput<C, FillDrawState> = turningInput(module);
    return {
      render: cx.decorate(turningRender(module)),
      inputs: {
        targetVerbs: input.targetVerbs,
        interpretMove: input.interpretMove,
        input: { requestKeys: input.requestKeys },
        statusbarText: input.statusbarText,
        uiCodec: input.uiCodec,
      },
      start(ui, b) {
        withoutDrag(ui);
        Object.assign(ui, { pencilMode: false, pin: null, placingSource: false });
        ui.scroll = null;
        ui.turns = startView(b.w, b.h);
        const { source } = ui.turns;
        ui.cursor = newCursor(source % b.w, Math.floor(source / b.w));
      },
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
      hint: turningHint(module),
      revealOne: (b, solved) => revealTurn(module, b, solved),
      animLength: turnAnimLength,
      noTextCopy: true,
      calloutsByIndex: true,
      // A turned piece's number says its shape, and is never done with.
      countsNumbers: () => false,
    };
  },
};
