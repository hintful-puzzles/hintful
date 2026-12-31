/** The gesture that moves a block, and moves it back (`block-input.ts`). */

import type { TurningBlocks } from "../block-draw.ts";
import { type BlockGesture, blockInput } from "../block-input.ts";
import { COMPILED_ALONE, cellOf, type GestureKind, SHOWS_NOTHING } from "./gesture.ts";

export const blockGesture: GestureKind<BlockGesture> = {
  moves: (blocks) => ({ ...COMPILED_ALONE, blocks }),
  make: (gesture, { rulesOf }) => ({
    shown: {
      ...SHOWS_NOTHING,
      // The drawing is type-erased, as the registry holds it.
      blocks: { gesture, rulesOf: rulesOf as unknown as TurningBlocks["rulesOf"] },
    },
    input: () => blockInput(gesture, rulesOf),
    step: () => null,
    press: { binder: gesture.block, cell: (_s, m) => cellOf(m, gesture.block) },
    // It moves the block back.
    secondary: true,
  }),
};
