/** The `table` segment: a letter a cell for several layers together. */

import { descNeedsOne } from "../../contract/desc-error.ts";
import { needAt } from "../../contract/need.ts";
import { readRunEnd, writeCounted } from "./counted.ts";
import { after, type SegmentKind } from "./segment.ts";

/**
 * A letter a cell for the layers `table` lists together: the letter stands for
 * the tuple of their values on that cell, the `rows`' first and the `series`'s
 * after them. A run of one letter is the letter and its count, from 2, and a
 * layer that is held `once` is held by exactly one cell (Sokoban's `swptdbfuv`
 * and a barrel's capital).
 */
export interface TableSegment {
  readonly table: readonly string[];
  /** The tuple of each letter, in the order of `table`. */
  readonly rows: Readonly<Record<string, readonly number[]>>;
  /** More letters: the first's tuple is `row`, and each next one's is the
   * same with `layer` one higher. */
  readonly series?: {
    readonly letters: string;
    readonly layer: string;
    readonly row: readonly number[];
  };
  /** The value each layer held once holds on its one cell. */
  readonly once: Readonly<Record<string, number>>;
  readonly before?: string;
}

/** Each letter of a table, with the tuple it stands for. */
const tableRows = ({
  rows,
  series,
  table,
}: TableSegment): Map<string, readonly number[]> => {
  const all = new Map<string, readonly number[]>(Object.entries(rows));
  if (series !== undefined) {
    const at = table.indexOf(series.layer);
    for (const [i, letter] of [...series.letters].entries())
      all.set(
        letter,
        series.row.map((v, k) => (k === at ? v + i : v)),
      );
  }
  return all;
};

export const table: SegmentKind<TableSegment> = after({
  encode(seg, { position }) {
    const letterOf = new Map<string, string>();
    for (const [letter, tuple] of tableRows(seg)) letterOf.set(tuple.join(","), letter);
    const layers = seg.table.map((name) => position[name]);
    const cells = Array.from(layers[0], (_, c) => {
      const letter = letterOf.get(layers.map((layer) => layer[c]).join(","));
      if (letter === undefined)
        throw new Error(`position: a cell no letter of ${seg.table.join(", ")} writes`);
      return letter;
    });
    return writeCounted(cells);
  },
  decode(seg, { r, size, position, afterEnd }) {
    const rows = tableRows(seg);
    const layers = seg.table.map(() => new Int32Array(size));
    const held = seg.table.map((name) => seg.once[name] ?? null);
    const counts = seg.table.map(() => 0);
    for (let c = 0; c < size; ) {
      const tuple = needAt(
        rows,
        r.char((l) => rows.has(l)),
        "the row of a letter",
      );
      const end = readRunEnd(r, c, size);
      for (const [k, layer] of layers.entries()) {
        layer.fill(tuple[k], c, end);
        if (tuple[k] === held[k]) counts[k] += end - c;
      }
      c = end;
    }
    for (const [k, name] of seg.table.entries()) position[name] = layers[k];
    afterEnd.push(() => {
      for (const [k, name] of seg.table.entries())
        if (held[k] !== null && counts[k] !== 1)
          r.fail(descNeedsOne(`starting square for the ${name}`, counts[k]));
    });
  },
});
