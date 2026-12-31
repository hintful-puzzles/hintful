/** A board whose lines are drawn from square to square (`play.trace`). */

import type { ModeBoard, ModeContext } from "../mode.ts";
import { editOf, type FillMode, withoutDrag } from "../mode.ts";
import { hasModeKey } from "../mode-keys.ts";
import { type FillDrawState, fillRender, type GridRender } from "../render.ts";
import { type TraceInput, traceInput } from "./input.ts";
import { traceDrawing, tracePrefs, traceUi } from "./ui.ts";

export const trace: FillMode = {
  name: "trace",
  claims: (module) => hasModeKey("trace", module),
  build(cx: ModeContext): ModeBoard {
    const { id, module } = cx;
    const look = { ...cx.look, own: traceDrawing(module.play) };
    // The renderer previews the input's stroke, and the input reads the board
    // where the renderer puts it: each is read only once both are built.
    const grid: GridRender = cx.decorate(
      fillRender(module, look, (b, ui) => input.previewed(b, ui)),
    );
    const input: TraceInput<FillDrawState> = traceInput(
      module,
      module.play,
      grid.origin,
    );
    return {
      render: grid,
      grid,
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
