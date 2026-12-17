import type { RowColRegion } from "../hint/latin-hint.ts";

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
