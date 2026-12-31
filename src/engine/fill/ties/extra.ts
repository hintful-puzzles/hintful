/** The ties of a board of buttons (`play.tie`): `state.ts` says what one is,
 * `input.ts` takes the presses that make it, and `draw.ts` draws it. */

import type { FillExtra } from "../extra.ts";
import { newNotesMode } from "../note-taking-cell.ts";
import { packTies, paintTies, ringTies } from "./draw.ts";
import { tieInput } from "./input.ts";

export const ties: FillExtra = {
  has: (play) => play.tie !== undefined,
  start: (ui) => {
    ui.notes = newNotesMode(null);
  },
  colors: () => ({ penciled: true }),
  pressed: { input: tieInput },
  drawn: ({ module }) => ({
    inTiles: {
      kind: "tie",
      pack: (into, seen) => packTies(module, into, seen),
      paint: paintTies,
    },
    outlinesSides: true,
    rings: ringTies,
  }),
};
