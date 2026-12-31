/** The `list` segment: a layer's pieces in reading order, each with its turn
 * where the pieces turn. */

import { DESC_REPEATED } from "../../contract/desc-error.ts";
import { after, type SegmentKind } from "./segment.ts";

/** The values of layer `list` in reading order with commas between them: as
 * many as the cells, from `from` up, each once, or where that is absent the
 * finished board's. While the variation `on`, where there is one, is on, the
 * letter of how far each is turned, by layer `turned`, follows it in place
 * of the comma. */
export interface ListSegment {
  readonly list: string;
  readonly from?: number;
  readonly turned?: {
    readonly layer: string;
    readonly letters: string;
    readonly on: string | null;
  };
  readonly before?: string;
}

/** How the pieces `seg` lists are turned on a board with these variations, or
 * `null` where it does not say. */
export const turnedOn = ({ turned }: ListSegment, variations: readonly string[]) =>
  turned !== undefined && (turned.on === null || variations.includes(turned.on))
    ? turned
    : null;

export const list: SegmentKind<ListSegment> = after({
  encode(seg, { position, variations }) {
    const turned = turnedOn(seg, variations);
    const values = Array.from(position[seg.list]);
    if (turned === null) return values.join(",");
    return values
      .map((v, c) => `${v}${turned.letters[position[turned.layer][c]]}`)
      .join("");
  },
  /** Each piece as many times as the list holds it. */
  decode(seg, { r, size, board, finished, position }) {
    const turned = turnedOn(seg, board.variations ?? []);
    const { from } = seg;
    const pieces =
      from === undefined
        ? finished()[seg.list]
        : Array.from({ length: size }, (_, c) => from + c);
    // How many of each piece are still to be read.
    const left = new Map<number, number>();
    for (const v of pieces) left.set(v, (left.get(v) ?? 0) + 1);
    const least = Math.min(...left.keys());
    const most = Math.max(...left.keys());
    const layer = new Int32Array(size);
    const turns = new Int32Array(size);
    for (let c = 0; c < size; c++) {
      if (c > 0 && turned === null) r.expect(",");
      layer[c] = r.int(least, most);
      const more = left.get(layer[c]) ?? 0;
      if (more === 0) r.fail(DESC_REPEATED);
      left.set(layer[c], more - 1);
      if (turned !== null)
        turns[c] = turned.letters.indexOf(r.char((l) => turned.letters.includes(l)));
    }
    position[seg.list] = layer;
    if (seg.turned !== undefined) position[seg.turned.layer] = turns;
  },
});
