/**
 * A draw's answer as the tier asked for wants it: a sample whose mend goes by
 * that tier's ladder is mended here, and every other is as it was drawn.
 */

import type { DrawnSample } from "../sample.ts";
import { searches } from "../search.ts";
import { mendedClumps } from "./clumps.ts";
import type { DealContext } from "./context.ts";
import { redrawn } from "./redrawn.ts";
import { type Drawn, drawSample } from "./samplers.ts";

/** {@link drawSample}, an answer of clumps, or one built to be redrawn,
 * mended for `tier`. At a search tier
 * the search mends its clues instead (`oneInMended`). */
export function drawForTier(
  sample: DrawnSample,
  cx: DealContext,
  tier: number,
): Drawn | null {
  const got = drawSample(sample, cx);
  if (got === null) return got;
  if ("build" in sample && sample.redrawn === true) {
    const g = redrawn(cx, got.g, tier);
    return g === null ? null : { ...got, g };
  }
  if (!("clumps" in sample)) return got;
  if (searches(cx.module) && tier === cx.module.tiers.length - 1) return got;
  const mended = mendedClumps(sample, cx, got.g, tier);
  return mended === null ? null : { ...mended, grown: {} };
}
