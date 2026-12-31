import { needAt } from "../../contract/need.ts";
import {
  type GridSpace,
  type Partition,
  popcount,
} from "../../solve/describe-runtime.ts";
import type { FillBoard, LadderedFillModule } from "../board.ts";
import { partitionIn } from "../clues.ts";
import { WHOLE_BOARD } from "../walk-steps.ts";
import type { CellRegion } from "./latin-hint.ts";

/** A region the walk reads a value's places in: a row or a column, or a
 * diagonal, a block or a part, named `diagonal` or by its partition's name. */
export type FillRegion = CellRegion &
  (
    | { readonly line: "row" | "col"; readonly index: number }
    | { readonly line?: undefined; readonly name: string; readonly cells: number[] }
  );

/** The units that are lines: rows, columns and diagonals. Any other unit is
 * the one partition among a space's units. */
const LINE_UNITS: ReadonlySet<string> = new Set(["rows", "cols", "lines", "diagonals"]);

/** What a board's regions are read off: its units, and the partitions its
 * rules hold distinct. */
type RegionsModule = LadderedFillModule & {
  readonly distinctParts?: readonly string[];
};

/** Each cell's regions, in the order a hidden single is named by: its
 * units in the description's order, then its part of each partition the
 * rules hold distinct. A region holds every value where its cells' domains
 * hold as many as it has cells, a value a line holds more than once
 * counted as its copies (Salad's empty square). */
export function regionsOf(
  module: RegionsModule,
  board: FillBoard,
  sp: GridSpace,
): FillRegion[][] {
  const repeat = module.repeatOf?.(sp, board.dealt) ?? null;
  const holdsEvery = (cells: readonly number[]): boolean => {
    let held = 0;
    for (const c of cells) held |= module.domainOf(sp, board.dealt, c);
    const copies = repeat !== null && held & (1 << repeat.value) ? repeat.times - 1 : 0;
    return popcount(held) + copies === cells.length;
  };
  const box = module.units.find((u) => !LINE_UNITS.has(u)) ?? "";
  const units = sp.units.map((L): FillRegion => {
    const cells = [...sp.lineCells[L]];
    const every = holdsEvery(cells);
    if (L < sp.h) return { line: "row", index: L, cells, holdsEvery: every };
    if (L < sp.h + sp.w)
      return { line: "col", index: L - sp.h, cells, holdsEvery: every };
    const name = sp.diagonals.includes(L) ? "diagonal" : box;
    return { name, cells, holdsEvery: every };
  });
  const unitAt = new Map(sp.units.map((L, k) => [L, units[k]]));
  // The whole board is one part, every cell's.
  const partition = (name: string): Pick<Partition, "cells" | "of"> =>
    name === WHOLE_BOARD
      ? { cells: [sp.cells], of: new Int32Array(sp.cells.length) }
      : partitionIn(board.dealt, name);
  const partitions = (module.distinctParts ?? []).map(partition);
  const parts = partitions.map((p, k) =>
    p.cells.map(
      (cells): FillRegion => ({
        name: (module.distinctParts ?? [])[k],
        cells: [...cells],
        holdsEvery: holdsEvery(cells),
      }),
    ),
  );
  return sp.cells.map((c) => [
    ...sp.unitsOf[c].map((L) => needAt(unitAt, L, "the region of a unit")),
    ...partitions.map((p, k) => parts[k][p.of[c]]),
  ]);
}
