import type { Reach } from "../fill/candidates/candidate-hint.ts";
import type { CellRegion, RowColRegion } from "../fill/candidates/latin-hint.ts";

/** The two regions of cell `(x, y)` in a plain Latin square: its row and its
 * column, in narration-preference order (row first), each holding every value. */
export function rowColRegions(x: number, y: number, w: number): RowColRegion[] {
  const row: number[] = [];
  const col: number[] = [];
  for (let k = 0; k < w; k++) {
    row.push(y * w + k);
    col.push(k * w + x);
  }
  return [
    { cells: row, holdsEvery: true, line: "row", index: y },
    { cells: col, holdsEvery: true, line: "col", index: x },
  ];
}

/** The reach, on a board `w` cells wide, of a value that may not repeat in a
 * cell's regions, whatever the value. */
export const regionReach =
  (w: number, regionsOf: (x: number, y: number) => readonly CellRegion[]): Reach =>
  (i) =>
    regionsOf(i % w, Math.floor(i / w)).flatMap((r) => Array.from(r.cells));
