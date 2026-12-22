/** The loop a rope makes at a bend, however sharp. */

import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import { meetings, rounded } from "./hooked-ropes-loops.ts";

/** A rope to a bend at (0, 0) and back, its ends 2 off it and `apart`. */
const hairpin = (apart: number): Point[] => [
  { x: -apart / 2, y: 2 },
  { x: 0, y: 0 },
  { x: apart / 2, y: 2 },
];

describe("a rope's loop at a bend", () => {
  it("opens a sharp bend, so a rope across it is crossed in two places", () => {
    // Drawn to a point, the two were 0.02 apart.
    const { at } = rounded(hairpin(0.2));
    const across = [
      { x: -1, y: 0.21 },
      { x: 1, y: 0.2 },
    ];
    const [p, q] = meetings(across, at).map(([x]) => across[0].x + 2 * x);
    expect(Math.abs(p - q)).toBeGreaterThan(0.2);
  });

  it("runs through the bend, from end to end, with no corner in it", () => {
    for (const apart of [0.2, 1, 3, 8]) {
      const line = hairpin(apart);
      const { at, of } = rounded(line);
      expect([at[0], at[at.length - 1]]).toEqual([line[0], line[2]]);
      expect(Math.min(...at.map((v) => Math.hypot(v.x, v.y)))).toBeLessThan(0.03);
      expect(of).toHaveLength(at.length - 1);
      for (let i = 1; i + 1 < at.length; i++) {
        const [u, v] = [
          Math.atan2(at[i].y - at[i - 1].y, at[i].x - at[i - 1].x),
          Math.atan2(at[i + 1].y - at[i].y, at[i + 1].x - at[i].x),
        ];
        const turn = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u)));
        expect(turn).toBeLessThan(0.5);
      }
    }
  });
});
