/** A rope's line between two boards. */

import { describe, expect, it } from "vitest";
import { resampled, tweened } from "./hooked-ropes-tween.ts";

const BENT = [
  { x: 0, y: 0 },
  { x: 3, y: 0 },
  { x: 3, y: 4 },
];
const STRAIGHT = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
];

describe("a rope's line between two boards", () => {
  it("keeps a line's ends and spaces its points evenly along it", () => {
    const at = resampled(BENT, 8);
    expect(at[0]).toEqual(BENT[0]);
    expect(at[7]).toEqual(BENT[2]);
    // 7 units long in 7 steps: the bend at 3 is the fourth point.
    expect(at[3]).toEqual({ x: 3, y: 0 });
  });

  it("starts on the old line and ends on the new", () => {
    expect(tweened(BENT, STRAIGHT, 0)).toEqual(resampled(BENT));
    expect(tweened(BENT, STRAIGHT, 1)).toEqual(resampled(STRAIGHT));
    const half = tweened(BENT, STRAIGHT, 0.5);
    expect(half?.[half.length - 1]).toEqual({ x: 6.5, y: 2 });
  });

  it("shrinks a rope taken out into its middle, and grows one put back", () => {
    const gone = tweened(STRAIGHT, null, 1) ?? [];
    expect(new Set(gone.map((p) => `${p.x},${p.y}`))).toEqual(new Set(["5,0"]));
    const back = tweened(null, STRAIGHT, 1) ?? [];
    for (const [i, p] of resampled(STRAIGHT).entries())
      expect(back[i].x).toBeCloseTo(p.x);
    expect(tweened(null, null, 0.5)).toBeNull();
  });
});
