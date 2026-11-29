import type { MarkKind } from "../../engine/contract/hint-words.ts";

/** A tile, by its number, wherever it sits; its mark includes the arrow that
 * slides it. */
export const TILE: MarkKind<number> = { name: "tile", key: (t) => `${t}` };
