/**
 * The partition a board is drawn walled and filled by, and each cell's part
 * of it.
 */

import type { Partition } from "../solve/describe-runtime.ts";
import { type FillModule, type SpaceOf, spaceOf } from "./board.ts";

/** The partition a board draws as walls and fills, by name: its boxes,
 * else the first it deals. */
const walledName = <C>(module: FillModule<C>): string | null =>
  module.boxes?.name ?? module.deal?.partitions?.[0] ?? null;

/** Whether the walled partition is the part played whole (Magnets' tile): a
 * piece its value paints across, which a fill would read as one placed, so
 * its walls alone tell it apart, on the cell surface. */
export const walledPlayedWhole = <C>(module: FillModule<C>): boolean =>
  module.play?.whole !== undefined && module.play.whole.part === walledName(module);

/** Each cell's part of the partition a board is walled by: the one among
 * its units where it has one (a Sudoku's blocks, cut or dealt), else the
 * first it deals; null where it has neither, or the partition is one a
 * variation deals and the board is without it. */
export function walledParts<C>(
  module: FillModule<C>,
  b: SpaceOf,
): ArrayLike<number> | null {
  const dealt = b.dealt as Readonly<Record<string, unknown>>;
  const name = walledName(module);
  if (name === null) return null;
  const parts = dealt[name] as Partition | undefined;
  if (parts !== undefined) return parts.of;
  if (module.boxes === undefined) return null;
  const sp = spaceOf(module, b);
  return Int32Array.from(sp.cells, (c) => sp.boxes.indexOf(sp.boxOf[c]));
}
