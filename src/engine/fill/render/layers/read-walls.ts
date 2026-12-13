/** The walls a board reads off its values or clues (`play.walls`), by
 * cell, as `regionWalls` numbers them. `surface.ts` paints them. */

import { pairWalls } from "../../../render/region-walls.ts";
import { type FillBoard, type FillModule, spaceOf } from "../../board.ts";

/** Each board's walls, a board being immutable. */
const readBoards = new WeakMap<object, Uint8Array>();

export function readWallsOf<C>(
  module: FillModule<C>,
  b: FillBoard<C>,
): Uint8Array | null {
  const { walled } = module;
  if (walled === undefined) return null;
  const known = readBoards.get(b);
  if (known !== undefined) return known;
  const sp = spaceOf(module, b);
  const n = b.w * b.h;
  const edgeOf = new Map<number, number>();
  for (const e of sp.edges)
    edgeOf.set(sp.edgeEnds[2 * e] * n + sp.edgeEnds[2 * e + 1], e);
  const out = pairWalls(
    b.w,
    b.h,
    (a, c) => {
      const e = edgeOf.get(a * n + c) ?? edgeOf.get(c * n + a);
      return e !== undefined && walled(b.values, sp, b.dealt, e);
    },
    // A rim is round values' walls; a board of lines has none of its own.
    module.answerSort === "cell",
  );
  readBoards.set(b, out);
  return out;
}
