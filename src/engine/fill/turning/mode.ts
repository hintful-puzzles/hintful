/** A board of pieces the player turns and locks (`play.turns`). */

import { newCursor } from "../../input/pointer.ts";
import type { BornModule } from "../game.ts";
import type { ModeBoard } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { type Claimed, hasModeKey } from "../mode-keys.ts";
import { newNotesMode } from "../note-taking-cell.ts";
import type { FillDrawState } from "../render.ts";
import { turnAnimLength, turningRender } from "./draw.ts";
import { turningHint } from "./hint.ts";
import { type TurningInput, turningInput } from "./input.ts";
import { revealTurn, startView } from "./turning.ts";
import { turningPrefs, turningUi } from "./ui.ts";
import type { TurningWords } from "./words.ts";

type TurningModule = Claimed<BornModule, "turning"> & TurningWords;

export const turning: FillMode<TurningModule> = {
  name: "turning",
  claims: (module): module is TurningModule => hasModeKey("turning", module),
  build(cx): ModeBoard {
    const { id, module } = cx;
    const input: TurningInput<FillDrawState> = turningInput(module);
    return {
      render: turningRender(module),
      inputs: {
        targetVerbs: input.targetVerbs,
        interpretMove: input.interpretMove,
        input: { requestKeys: input.requestKeys },
        statusParts: input.statusParts,
        uiCodec: input.uiCodec,
      },
      prefs: turningPrefs(module.play),
      start(ui, b) {
        withoutDrag(ui);
        ui.notes = newNotesMode(null);
        const view = startView(b.w, b.h);
        turningUi.put(ui, { view, placingSource: false, scroll: null });
        const { source } = view;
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
