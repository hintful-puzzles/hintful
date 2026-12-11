/** The colors the clues of a colored kind wear (`play.colored`): each clue
 * one of four fills, worn by its square and by the finished region holding
 * it. `surface.ts` paints them. */

import { regionFills } from "../../../generate/region-fill.ts";
import { wallGroups } from "../../../solve/described-rules.ts";
import {
  type Clues,
  type FillBoard,
  type FillModule,
  listOf,
  ruledValues,
  spaceOf,
} from "../../board.ts";
import type { FillPlay } from "../../play.ts";
import { finishedOf } from "./finished.ts";

/** The number of fills the clues take turns at (`REGION_SURFACES`). */
const FILLS = 4;

/** Each clue's fill by its square, a board's clues being its own. */
const clueTints = new WeakMap<object, Int32Array>();

/**
 * Each square's clue's fill, -1 where it holds none of kind `kind`. The
 * fills color the board's division into the squares nearest each clue, so
 * that clues nearer each other than any third differ. It is not the
 * answer's division: a fill must not say which clues' regions meet.
 */
function tintsOfClues<C extends Clues<C>>(b: FillBoard<C>, kind: keyof C): Int32Array {
  const known = clueTints.get(b.dealt as object);
  if (known !== undefined) return known;
  const { w, h } = b;
  const clues = listOf(b.dealt, kind).at;
  const out = new Int32Array(w * h).fill(-1);
  if (clues.length > 0) {
    const nearest = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      clues.forEach((c, k) => {
        const d =
          Math.abs((c % w) - (i % w)) + Math.abs(Math.floor(c / w) - Math.floor(i / w));
        if (d < bestDistance) [best, bestDistance] = [k, d];
      });
      nearest[i] = best;
    }
    const fills = regionFills(nearest, w, FILLS);
    clues.forEach((c, k) => {
      out[c] = fills[k];
    });
  }
  clueTints.set(b.dealt as object, out);
  return out;
}

/**
 * Per square of board `b`, one more than the fill it wears, or 0: its
 * clue's, where it holds one of the colored kind; and on a finished region
 * (`finished.ts`), the clue's it holds, on every square of it.
 */
export function tintsOf<C extends Clues<C>>(
  module: FillModule<C>,
  play: FillPlay,
  b: FillBoard<C>,
): Uint8Array | null {
  const kind = play.colored as keyof C | undefined;
  if (kind === undefined) return null;
  const clue = tintsOfClues(b, kind);
  const out = Uint8Array.from(clue, (t) => t + 1);
  const finished = finishedOf(module, b);
  const wall = play.primary;
  if (finished === null || wall === undefined) return out;
  const groups = wallGroups(ruledValues(module, b), spaceOf(module, b), wall);
  for (const G of groups.cells.values()) {
    if (finished[G[0]] !== 1) continue;
    const held = G.find((c) => clue[c] >= 0);
    if (held === undefined) continue;
    for (const c of G) out[c] = clue[held] + 1;
  }
  return out;
}
