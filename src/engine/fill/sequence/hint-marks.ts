/**
 * A hint step's marks on a board numbered along one path, by square, as its
 * renderer (`draw.ts`) reads them.
 */

import { type Narration, SQUARE, stepMarks } from "../../contract/hint-words.ts";
import { PATH_LINK, ROUTE_PATH } from "../marks.ts";

export const HINT_RING = 1;
export const HINT_OUTLINE = 2;
export const HINT_HATCH = 4;

export interface SequenceHintMarks {
  /** Each square's `HINT_*` bits. */
  readonly hinted: Uint8Array;
  /** The squares each route square's line runs toward. */
  readonly routed: readonly (readonly number[])[];
  /** The dealt links a step reasons from, by their edges. */
  readonly links: ReadonlySet<number>;
}

/** The marks of `step` on a board of `size` squares holding `values`. */
export function sequenceHintMarks(
  values: ArrayLike<number>,
  size: number,
  step?: { readonly words?: Narration } | null,
): SequenceHintMarks {
  const marks = stepMarks(step);
  const hinted = new Uint8Array(size);
  for (const c of marks.of("ring", SQUARE)) hinted[c] |= HINT_RING;
  for (const c of marks.of("outline", SQUARE)) hinted[c] |= HINT_OUTLINE;
  for (const c of marks.of("stripes", SQUARE)) hinted[c] |= HINT_HATCH;
  // A whole run's route rings the squares it still has to fill, with the
  // path's line inside each ring. Its placed ends, and a number placed along it
  // since, are not ringed: a ring cannot always fit round a number of three
  // digits, and the lines in the rings beside them point at them.
  const route = marks.of("ring", ROUTE_PATH);
  for (const c of route) if (values[c] === 0) hinted[c] |= HINT_RING;
  const routed: number[][] = Array.from({ length: size }, () => []);
  for (let k = 1; k < route.length; k++) {
    routed[route[k - 1]].push(route[k]);
    routed[route[k]].push(route[k - 1]);
  }
  return { hinted, routed, links: new Set(marks.of("outline", PATH_LINK)) };
}
