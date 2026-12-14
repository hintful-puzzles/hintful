/**
 * The deal of a board on a tiling: a patch drawn (`generate/patch.ts`), and
 * the ordinary deal run on its grid. The desc it makes is the grid's own
 * description before the clues (`tessellation.ts`).
 *
 * **An aperiodic patch that runs out of boards is drawn again**, the patch
 * being what was unfavorable and not the params: upstream loopy.c keeps the
 * one patch and concedes that it "can loop for ever". Any other tiling's
 * patch is the same each draw, so it is given the deal's own bound.
 */

import type { Grid, GridType } from "../../board/grid/index.ts";
import { RetryLimitExceeded, retryLimit } from "../../contract/retry-limit.ts";
import { drawPatch, patchVaries } from "../../generate/patch.ts";
import type { RandomState } from "../../random/index.ts";
import { writeTiling } from "../tessellation.ts";

/**
 * An aperiodic deal's patches, and the boards drawn on each before another.
 *
 * **Whether a small patch can carry a tier is a property of its shape, and a
 * shape that cannot is common.** Counted 2026-10-06 on Loopy with each patch
 * given 10,000 boards: three faces around a point carry Easy, Tricky and Hard
 * on the first board and never Normal; a ring of four, five or six faces
 * around a point never carries Hard, and the ring of four never Normal. At
 * 3x7 Penrose (rhombs) 96% of patches are the three faces, and at 4x3 Penrose
 * (kite/dart) 85% are a ring, so a Normal deal there, or a Hard one, is mostly
 * a wait for the patch that can.
 */
const PATCHES = 200;
const PATCH_BOARDS = 500;

export function dealOnPatches(
  type: GridType,
  w: number,
  h: number,
  rs: RandomState,
  /** The deal on one patch, in at most `boards` boards where given. */
  deal: (grid: Grid, boards?: number) => { desc: string; aux: string },
): { desc: string; aux: string } {
  const varies = patchVaries(type);
  const patches = retryLimit("fill: deal on a patch", varies ? PATCHES : 1);
  for (;;) {
    patches();
    const patch = drawPatch(type, w, h, rs);
    try {
      const { desc, aux } = deal(patch.grid, varies ? PATCH_BOARDS : undefined);
      return { desc: writeTiling(patch.desc, desc), aux };
    } catch (e) {
      if (!varies || !(e instanceof RetryLimitExceeded)) throw e;
    }
  }
}
