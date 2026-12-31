/** A board numbered along one path (`play.sequence`). */

import { numberKeys } from "../../input/key-labels.ts";
import { status } from "../answer.ts";
import type { BornModule } from "../game.ts";
import type { ModeBoard } from "../mode.ts";
import { editOf, type FillMode } from "../mode.ts";
import { type Claimed, hasModeKey } from "../mode-keys.ts";
import { applyMove } from "../notes.ts";
import type { FillDrawState } from "../render.ts";
import { sequenceHint } from "./hint.ts";
import { sequenceBoard } from "./input.ts";
import { sequencePrefs } from "./prefs.ts";
import type { SequenceWords } from "./words.ts";

type SequenceModule = Claimed<BornModule, "sequence"> & SequenceWords;

export const sequence: FillMode<SequenceModule> = {
  name: "sequence",
  claims: (module): module is SequenceModule => hasModeKey("sequence", module),
  build(cx): ModeBoard {
    const { id, module, reading } = cx;
    const board = sequenceBoard<FillDrawState>(
      module,
      (b, edit) => applyMove(module, b, edit),
      (b) => status(module, reading, b) === "solved",
    );
    const { input } = board;
    return {
      render: board.render,
      prefs: sequencePrefs,
      inputs: {
        interpretMove: input.interpretMove,
        input: { requestKeys: () => numberKeys() },
      },
      start: (ui, b) => input.start(ui, b),
      changedState: input.changedState,
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
      hint: sequenceHint(module, module.play.sequence),
      calloutsByIndex: true,
      keysActAt: input.keysActAt,
      // A numbered path's numbers are placed, never done with.
      countsNumbers: () => false,
    };
  },
};
