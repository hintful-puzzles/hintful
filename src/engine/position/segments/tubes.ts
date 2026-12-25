/** The `tubes` segment: columns of balls, each read from its bottom, or from
 * its top where it hangs. */

import { DESC_UNBALANCED_TUBES } from "../../contract/desc-error.ts";
import { after, type SegmentKind } from "./segment.ts";

/**
 * Each column of layer `tubes` from its bottom up, or from its top down where
 * the columns are strings that `hangs` says hang, one of `letters` a ball,
 * the letter at the value's place from 1, and a column's empty slots, value
 * 0, left out. Columns are split by `break`. Every color a board holds has
 * as many balls as a column does slots.
 */
export interface TubesSegment {
  readonly tubes: string;
  readonly letters: string;
  readonly break: string;
  readonly hangs?: true;
  readonly before?: string;
}

/** The rows of a column `h` high in the order its balls are written. */
const rowsOf = ({ hangs }: TubesSegment, h: number): number[] =>
  Array.from({ length: h }, (_, i) => (hangs === true ? i : h - 1 - i));

export const tubes: SegmentKind<TubesSegment> = after({
  encode(seg, { w, position }) {
    const { letters } = seg;
    const layer = position[seg.tubes];
    const h = layer.length / w;
    const columns = Array.from({ length: w }, (_, x) => {
      let tube = "";
      for (const y of rowsOf(seg, h)) {
        const v = layer[y * w + x];
        if (v < 0 || v > letters.length)
          throw new Error(
            `position: ${seg.tubes} past its letters, which its desc writes`,
          );
        if (v !== 0) tube += letters[v - 1];
      }
      return tube;
    });
    return columns.join(seg.break);
  },
  decode(seg, { r, board: { w, h }, bounds, position, afterEnd }) {
    const most = bounds()[seg.tubes][1];
    const letters = seg.letters.slice(0, most);
    const layer = new Int32Array(w * h);
    const counts = new Array<number>(most + 1).fill(0);
    for (let x = 0; x < w; x++) {
      if (x > 0) r.expect(seg.break);
      for (const y of rowsOf(seg, h)) {
        const l = r.peek();
        if (l === null || !letters.includes(l)) break;
        r.char();
        const v = letters.indexOf(l) + 1;
        layer[y * w + x] = v;
        counts[v]++;
      }
    }
    position[seg.tubes] = layer;
    afterEnd.push(() => {
      if (counts.some((n, v) => v > 0 && n !== h)) r.fail(DESC_UNBALANCED_TUBES);
    });
  },
});
