import { describe, expect, it } from "vitest";
import { OCTANTS, octantOf } from "./octants.ts";

describe("the octant of an offset", () => {
  it("is the compass, clockwise from north, with a diagonal wide as a side", () => {
    OCTANTS.forEach(({ x, y }, octant) => {
      expect(octantOf(x, y)).toBe(octant);
      expect(octantOf(5 * x, 5 * y)).toBe(octant);
    });
    // Two across and one up is nearer north-east than east; the ratio that
    // splits them is the tangent of 22.5 degrees.
    expect(octantOf(2, -1)).toBe(1);
    expect(octantOf(5, -1)).toBe(2);
  });
});
