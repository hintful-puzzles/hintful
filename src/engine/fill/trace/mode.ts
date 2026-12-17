/** A board whose lines are drawn from square to square (`play.trace`). */

import type { Clues } from "../board.ts";
import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { type FillDrawState, type FillRender, fillRender } from "../render.ts";
import { type TraceInput, traceInput } from "./input.ts";
import { tracePrefs, traceUi } from "./ui.ts";

export const trace: FillMode = {
  name: "trace",
  claims: (module) => module.play.trace !== undefined,
  build<C extends Clues<C> & object>(cx: ModeContext<C>): ModeBoard<C> {
    const { id, module } = cx;
    // The renderer previews the input's stroke, and the input reads the board
    // where the renderer puts it: each is read only once both are built.
    const render: FillRender<C> = cx.decorate(
      fillRender(module, cx.look, (b, ui) => input.previewed(b, ui)),
    );
    const input: TraceInput<C, FillDrawState> = traceInput(
      module,
      module.play,
      render.origin,
    );
    return {
      render,
      inputs: { interpretMove: input.interpretMove },
      prefs: tracePrefs(module.play),
      start(ui) {
        ui.stroke = null;
        traceUi.put(ui, { lattice: false });
        withoutDrag(ui);
      },
      changed(ui) {
        // The line being drawn ran over the board that was replaced.
        ui.stroke = null;
      },
      gesture: (b, _ui, ds, move) => input.gesture(b, ds, editOf(id, move)),
    };
  },
};
