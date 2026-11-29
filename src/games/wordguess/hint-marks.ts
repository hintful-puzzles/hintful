/**
 * The marks Wordguess draws, as the engine's kinds (`hint-words.ts`): the
 * squares of the working row a suggested guess goes in, and the scored rows a
 * callout names. `render.ts` paints them.
 */

import type { MarkKind } from "../../engine/contract/hint-words.ts";

/** A square of the working row, by position, where a guess's letter goes. */
export const SQUARE: MarkKind<number> = { name: "square", key: (p) => `${p}` };

/** A scored row, by index, taken as a whole. */
export const ROW: MarkKind<number> = { name: "row", key: String, unit: () => "" };
