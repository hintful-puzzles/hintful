import { describe, expect, it } from "vitest";
import { clamp } from "./clamp.ts";

describe("clamp", () => {
  it("holds a value to its range, the value first", () => {
    expect(clamp(5, 1, 9)).toBe(5);
    expect(clamp(-3, 1, 9)).toBe(1);
    expect(clamp(12, 1, 9)).toBe(9);
  });

  it("gives the low bound when the range is empty", () => {
    expect(clamp(5, 0, -4)).toBe(0);
  });
});
