/** A letter a cell in reading order, a run of one letter written as the letter
 * and its count, from 2: how `pieces` and `table` write their cells. */

import { DESC_TOO_LONG } from "../../contract/desc-error.ts";
import { isDigit } from "../../game-id/decimal.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";

/** `cells` written so, a cell that is `alone` never counted into a run. */
export function writeCounted(
  cells: readonly string[],
  alone: (cell: string) => boolean = () => false,
): string {
  let out = "";
  for (let c = 0; c < cells.length; ) {
    let end = c + 1;
    while (!alone(cells[c]) && cells[end] === cells[c]) end++;
    out += end - c > 1 ? `${cells[c]}${end - c}` : cells[c];
    c = end;
  }
  return out;
}

/** After a letter read for cell `c` of `size`, the cell its run ends before. */
export function readRunEnd(r: DescReader, c: number, size: number): number {
  const end = c + (r.peekIs(isDigit) ? r.int(2, size) : 1);
  if (end > size) r.fail(DESC_TOO_LONG);
  return end;
}
