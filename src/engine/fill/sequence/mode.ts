/** A board numbered along one path (`play.sequence`). */

import { numberKeys } from "../../input/key-labels.ts";
import { status } from "../answer.ts";
import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode } from "../mode.ts";
import { applyMove } from "../notes.ts";
import type { FillDrawState } from "../render.ts";
import { type SequencePlay, sequenceHint } from "./hint.ts";
import { sequenceBoard } from "./input.ts";
import { sequencePrefs } from "./prefs.ts";

export const sequence: FillMode = {
  name: "sequence",
  claims: (module) => module.play.sequence !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module, reading } = cx;
    const board = sequenceBoard<C, FillDrawState>(
      module,
      (b, edit) => applyMove(module, b, edit),
      (b) => status(module, reading, b) === "solved",
    );
    const { input } = board;
    return {
      render: cx.decorate(board.render),
      prefs: sequencePrefs,
      inputs: {
        interpretMove: input.interpretMove,
        input: { requestKeys: () => numberKeys() },
      },
      start: (ui, b) => input.start(ui, b),
      changedState: input.changedState,
      gesture: (b, ui, ds, move) => input.gesture(b, ui, ds, editOf(id, move)),
      hint: sequenceHint(module, module.play.sequence as SequencePlay),
      calloutsByIndex: true,
      keysActAt: input.keysActAt,
      // A numbered path's numbers are placed, never done with.
      countsNumbers: () => false,
    };
  },
};
