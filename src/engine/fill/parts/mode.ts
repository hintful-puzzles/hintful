/** A board whose cells are parts (`deal.parts`): a board of numbers, drawn and
 * aimed at over its squares. */

import type { FillMode } from "../mode.ts";
import { typedBoard } from "../numbers/mode.ts";
import { partsAim } from "./aim.ts";
import { geometryOfParts, partsRender } from "./draw.ts";
import { partsPrefs, partsUi } from "./ui.ts";

export const parts: FillMode = {
  name: "parts",
  claims: (module) => module.deal.parts !== undefined,
  build(cx) {
    const { module } = cx;
    const geometry = geometryOfParts(
      module,
      module.deal.parts as NonNullable<typeof module.deal.parts>,
    );
    const typed = typedBoard(
      cx,
      () => ({ render: partsRender(module, cx.look, geometry), grid: null }),
      (render) => partsAim(geometry, render.origin),
    );
    return {
      ...typed,
      prefs: partsPrefs,
      start(ui, b) {
        typed.start?.(ui, b);
        partsUi.put(ui, { square: null, partNumbers: false, largeNotes: false });
      },
    };
  },
};
