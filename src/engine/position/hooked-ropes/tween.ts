/**
 * A move's ropes in between: each rope's drawn line, from the old board's
 * to the new one's, at the same fraction of its length on both, so a move
 * re-lays the tangle smoothly instead of at once. A rope taken out shrinks
 * into the middle of its line, and one put back by an undo grows from it.
 */

import { between, distance } from "../../board/plane.ts";
import type { Point } from "../../contract/types.ts";

/** How many points a rope's line is drawn with between two boards. */
const SAMPLES = 64;

/** `line` at `n` points evenly along its length. */
export function resampled(line: readonly Point[], n = SAMPLES): Point[] {
  const lengths = [0];
  for (let k = 1; k < line.length; k++)
    lengths.push(lengths[k - 1] + distance(line[k], line[k - 1]));
  const total = lengths[lengths.length - 1];
  if (line.length < 2 || total === 0) return Array.from({ length: n }, () => line[0]);
  const out: Point[] = [];
  let k = 1;
  for (let i = 0; i < n; i++) {
    const d = (total * i) / (n - 1);
    while (k < line.length - 1 && lengths[k] < d) k++;
    const span = lengths[k] - lengths[k - 1];
    const f = span === 0 ? 0 : (d - lengths[k - 1]) / span;
    out.push(between(line[k - 1], line[k], f));
  }
  return out;
}

/** The line `f` of the way from `from` to `to`: either may be absent, a rope
 * off the board, which is drawn as the middle of the other. */
export function tweened(
  from: readonly Point[] | null,
  to: readonly Point[] | null,
  f: number,
): Point[] | null {
  if (from === null && to === null) return null;
  const a = resampled(from ?? collapsed(to as readonly Point[]));
  const b = resampled(to ?? collapsed(from as readonly Point[]));
  return a.map((p, i) => between(p, b[i], f));
}

/** `line` shrunk to its middle point. */
function collapsed(line: readonly Point[]): Point[] {
  const [mid] = resampled(line, 3).slice(1, 2);
  return [mid, mid];
}
