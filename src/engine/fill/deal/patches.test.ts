/**
 * The deal over patches: an aperiodic patch that runs out of boards is drawn
 * again, and any other tiling's running out is the deal's.
 */

import { describe, expect, it } from "vitest";
import type { Grid } from "../../board/grid/index.ts";
import { RetryLimitExceeded } from "../../contract/retry-limit.ts";
import { randomNew } from "../../random/index.ts";
import { dealOnPatches } from "./patches.ts";

/** A deal that finds no board on its first `failing` patches, recording
 * each patch and the boards it was given there. */
function deals(failing: number) {
  const seen: { grid: Grid; boards?: number }[] = [];
  const deal = (grid: Grid, boards?: number) => {
    seen.push({ grid, boards });
    if (seen.length <= failing) throw new RetryLimitExceeded("test", 1);
    return { desc: "clues", aux: "answer" };
  };
  return { seen, deal };
}

describe("a deal on patches", () => {
  it("draws an aperiodic patch again where its boards run out", () => {
    const { seen, deal } = deals(2);
    const got = dealOnPatches("penrose_p3_thick", 5, 5, randomNew("again"), deal);
    expect(seen.length).toBe(3);
    expect(new Set(seen.map((s) => s.grid)).size).toBe(3);
    // Each patch has a bound of its own to run out of.
    expect(seen[0].boards).toBeGreaterThan(0);
    // The desc names the patch dealt on, before the clues.
    expect(got.desc).toMatch(/^.+_clues$/);
    expect(got.aux).toBe("answer");
  });

  it("gives any other tiling the deal's own bound, and lets it run out", () => {
    const { seen, deal } = deals(1);
    expect(() => dealOnPatches("honeycomb", 4, 4, randomNew("fixed"), deal)).toThrow(
      RetryLimitExceeded,
    );
    expect(seen.length).toBe(1);
    expect(seen[0].boards).toBeUndefined();
  });
});
