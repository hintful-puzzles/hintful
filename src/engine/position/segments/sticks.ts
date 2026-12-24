/** The `sticks` segment: a pile of sticks or ropes, from the bottom up. */

import { DESC_HIDDEN_ORDER } from "../../contract/desc-error.ts";
import { type OfRuleset, ofRuleset } from "../of-ruleset.ts";
import {
  crossingsOf,
  dotsReadable,
  pileReadable,
  STICKS_SIDE,
  sticksOf,
} from "../sticks.ts";
import type { SegmentKind } from "./segment.ts";

/** The layers `sticks` of each piece's points, a piece to a cell: each
 * point's x and y in turn, with commas between them, and `;` between pieces.
 * A pile whose order a player could not see is refused: at its crossings
 * (`pileReadable`), or, where `dots` is given, at its dots (`dotsReadable`).
 * `meets` and `dots` name the relations the segment reads off the pile, and
 * never writes: the pieces each meets, and those with a dot on each.
 *
 * Where a ruleset's pieces run through fewer points than `sticks` has layers
 * for, `through` says how many each ruleset's do: the desc writes those
 * alone, the other layers are 0, and a piece through two points has no dot, so
 * its pile's order is read at its crossings. */
export interface SticksSegment {
  readonly sticks: readonly string[];
  readonly through?: OfRuleset<number>;
  readonly meets?: string;
  readonly dots?: string;
}

/** The layers the pieces' points are on, on a board of `sizes`. */
export const pointLayers = (
  { sticks: layers, through }: Pick<SticksSegment, "sticks" | "through">,
  sizes: object,
): readonly string[] =>
  through === undefined ? layers : layers.slice(0, 2 * ofRuleset(through, sizes));

export const sticks: SegmentKind<SticksSegment> = {
  encode: (seg, { position, dealt }) =>
    sticksOf(position, pointLayers(seg, dealt))
      .map(({ points }) => points.map((p) => `${p.x},${p.y}`).join(","))
      .join(";"),
  decode(seg, { r, board, size, position, dealt, afterEnd }) {
    const ends = pointLayers(seg, board.sizes ?? {});
    const layers = seg.sticks.map(() => new Float64Array(size));
    for (let c = 0; c < size; c++) {
      if (c > 0) r.expect(";");
      for (const [k, layer] of layers.slice(0, ends.length).entries()) {
        if (k > 0) r.expect(",");
        layer[c] = r.int(0, STICKS_SIDE);
      }
    }
    for (const [k, name] of seg.sticks.entries()) position[name] = layers[k];
    afterEnd.push(() => {
      const pile = sticksOf(position, ends);
      let meets: readonly (readonly number[])[];
      if (seg.dots === undefined || ends.length === 4) {
        if (!pileReadable(pile)) r.fail(DESC_HIDDEN_ORDER);
        if (seg.dots !== undefined) dealt[seg.dots] = pile.map(() => []);
        meets = crossingsOf(pile);
      } else {
        const read = dotsReadable(pile);
        if (read === null) return r.fail(DESC_HIDDEN_ORDER);
        dealt[seg.dots] = read.dots.map((d) => [...d]);
        meets = read.meets;
      }
      if (seg.meets !== undefined)
        dealt[seg.meets] = meets.map((m) => [...m].sort((a, b) => a - b));
    });
  },
};
