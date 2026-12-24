/** The modes whose board is read on a space of their own, registered apart
 * from `states.ts`: a state is read on a space, so this can read none. */

import type { GridSpace } from "../solve/describe-runtime.ts";
import { bandsSpace } from "./bands/bands.ts";
import type { FillModule } from "./board.ts";
import { turnedSpace } from "./turning/turning.ts";

/** A board as a mode's space is found from it. */
type Shaped = Parameters<typeof turnedSpace>[1];

const SPACES = [turnedSpace, bandsSpace];

/** The space a board of `module`'s is read on where its mode has its own,
 * else `null`. */
export function modeSpace(module: FillModule, b: Shaped): GridSpace | null {
  for (const space of SPACES) {
    const sp = space(module, b);
    if (sp !== null) return sp;
  }
  return null;
}
