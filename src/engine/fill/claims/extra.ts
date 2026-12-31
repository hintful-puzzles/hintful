/**
 * The claims of a board of walls (`play.claims`): a rectangle dragged round a
 * clue is that clue's, and may still grow until its rules hold. `claims.ts`
 * says which groups are claims and how their walls are read, `drag.ts` takes
 * the drag, and `tints.ts` draws them.
 */

import { REGION_LINES } from "../../color/colors.ts";
import { liveDrag } from "../../input/pointer.ts";
import type { FillExtra } from "../extra.ts";
import { CLAIM_DRAG_SAYS, claimInput, claimSize, claimUi } from "./drag.ts";
import { claimTints } from "./tints.ts";

export const claims: FillExtra = {
  has: (play) => play.claims !== undefined,
  start: (ui) => {
    claimUi.put(ui, { drag: null });
  },
  dragging: (ui) => liveDrag(claimUi.peek(ui).drag ?? null)?.dragged === true,
  status: claimSize,
  colors: (play) => (play.colored === undefined ? {} : { tintLines: REGION_LINES }),
  pressed: { drags: CLAIM_DRAG_SAYS, input: claimInput },
  drawn: ({ module }) => ({
    tints: (b, clue, out) => claimTints(module, b, clue, out),
  }),
};
