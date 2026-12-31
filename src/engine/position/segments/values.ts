/** The `values` segment: each cell's value of one layer. */

import {
  DESC_MALFORMED,
  DESC_OUT_OF_RANGE,
  DESC_REPEATED,
} from "../../contract/desc-error.ts";
import { need } from "../../contract/need.ts";
import { digitValue, isDigit } from "../../game-id/decimal.ts";
import type { DescReader } from "../../game-id/desc-reader.ts";
import { after, type SegmentKind } from "./segment.ts";

/** Each cell's value of layer `values` in reading order, any of its bounds,
 * with commas between them, or one digit each where `digits`, or one of
 * `letters` each, the value's place in them. */
export interface ValuesSegment {
  readonly values: string;
  /** Held exactly: a layer of every integer. */
  readonly open?: true;
  readonly digits?: true;
  readonly letters?: string;
  /** The one cell of layer `layer` that holds `once`, written as `letter` in
   * place of value `of`'s own letter. */
  readonly mark?: {
    readonly layer: string;
    readonly letter: string;
    readonly of: number;
    readonly once: number;
  };
  readonly before?: string;
}

/** A letter a cell into `layer`, and the cell the mark's letter is on. */
function readLetters(
  r: DescReader,
  letters: string,
  mark: ValuesSegment["mark"],
  layer: Int32Array | Float64Array,
): number | null {
  let marked: number | null = null;
  for (let c = 0; c < layer.length; c++) {
    const l = r.char(
      (l) => letters.includes(l) || (mark !== undefined && l === mark.letter),
    );
    if (mark !== undefined && l === mark.letter) {
      if (marked !== null) r.fail(DESC_REPEATED);
      marked = c;
      layer[c] = mark.of;
    } else layer[c] = letters.indexOf(l);
  }
  return marked;
}

/** A number a cell into `layer`, of `least` to `most`: a digit, or numbers
 * between commas. */
function readNumbers(
  r: DescReader,
  digits: boolean,
  [least, most]: readonly [number, number],
  layer: Int32Array | Float64Array,
): void {
  for (let c = 0; c < layer.length; c++) {
    if (digits) {
      layer[c] = need(digitValue(r.char(isDigit)), "the value of a digit");
      if (layer[c] < least || layer[c] > most) r.fail(DESC_OUT_OF_RANGE);
    } else {
      if (c > 0) r.expect(",");
      layer[c] = r.int(least, most);
    }
  }
}

export const values: SegmentKind<ValuesSegment> = after({
  encode(seg, { position }) {
    const values = Array.from(position[seg.values]);
    if (seg.digits === true && values.some((v) => v < 0 || v > 9))
      throw new Error(`position: ${seg.values} past a digit, which its desc writes`);
    if (seg.letters === undefined) return values.join(seg.digits === true ? "" : ",");
    const { letters, mark } = seg;
    if (values.some((v) => v < 0 || v >= letters.length))
      throw new Error(
        `position: ${seg.values} past its letters, which its desc writes`,
      );
    const marked = mark === undefined ? null : position[mark.layer].indexOf(mark.once);
    return values
      .map((v, c) => (c === marked && mark !== undefined ? mark.letter : letters[v]))
      .join("");
  },
  decode(seg, { r, size, bounds, position }) {
    // The bounds are asked for whichever way the values are written.
    const within = bounds()[seg.values];
    const layer = seg.open === true ? new Float64Array(size) : new Int32Array(size);
    let marked: number | null = null;
    if (seg.letters !== undefined)
      marked = readLetters(r, seg.letters, seg.mark, layer);
    else readNumbers(r, seg.digits === true, within, layer);
    position[seg.values] = layer;
    if (seg.mark === undefined) return;
    if (marked === null) r.fail(DESC_MALFORMED);
    const on = new Int32Array(size);
    on[marked ?? 0] = seg.mark.once;
    position[seg.mark.layer] = on;
  },
});
