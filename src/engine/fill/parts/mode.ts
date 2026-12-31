/** A board whose cells are parts (`deal.parts`): a board of numbers, drawn and
 * aimed at over its squares. */

import type { BornModule } from "../game.ts";
import type { FillDeal } from "../game-id.ts";
import type { FillMode } from "../mode.ts";
import { typedBoard } from "../numbers/mode.ts";
import { partsAim } from "./aim.ts";
import { geometryOfParts, partsRender } from "./draw.ts";
import { partsPrefs, partsUi } from "./ui.ts";

type PartsModule = BornModule & {
  readonly deal: Required<Pick<FillDeal, "parts">>;
};

export const parts: FillMode<PartsModule> = {
  name: "parts",
  claims: (module): module is PartsModule => module.deal.parts !== undefined,
  build(cx) {
    const { module } = cx;
    const geometry = geometryOfParts(module, module.deal.parts);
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
