import { describe, expect, it } from "vitest";
import { describedSpace, ray, straight } from "./describe-runtime.ts";

describe("a line kept by the space it is on", () => {
  // Every game on a board of one size shares its space, and what it keeps.
  it("is not spoiled by one asked for from off the board", () => {
    const sp = describedSpace([], 3, 3);
    expect(ray(sp, 8, -1)).toEqual([]);
    expect(ray(sp, 7, 8)).toEqual([8]);
    expect(straight(sp, 15, -1)).toEqual([]);
    expect(straight(sp, 14, 15)).toEqual([14, 15]);
  });
});
