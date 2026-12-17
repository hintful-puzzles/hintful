/** A board whose cells are parts (`deal.parts`): a board of numbers, drawn and
 * aimed at over its squares. */

import type { FillMode } from "../mode.ts";
import { typedBoard } from "../numbers/mode.ts";
import { partsAim } from "../parts-aim.ts";
import { geometryOfParts, partsRender } from "../parts-render.ts";

export const parts: FillMode = {
  name: "parts",
  claims: (module) => module.deal.parts !== undefined,
  build(cx) {
    const { module } = cx;
    const geometry = geometryOfParts(
      module,
      module.deal.parts as NonNullable<typeof module.deal.parts>,
    );
    return typedBoard(
      cx,
      () => partsRender(module, cx.look, geometry),
      (render) => partsAim(geometry, render.origin),
    );
  },
};
