import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { findRect, rectangleDivision } from "./rectangles.ts";

/** Each rectangle of a division, by its top-left square. */
function rectangles(w: number, h: number, grid: Int32Array) {
  const out = [];
  for (let c = 0; c < w * h; c++)
    if (grid[c] === c) out.push(findRect(w, h, grid, c % w, Math.floor(c / w)));
  return out;
}

describe("a division into rectangles", () => {
  it("tiles the board with rectangles of two squares or more, each named by its top-left square", () => {
    for (const [w, h, stretch] of [
      [7, 7, 0],
      [8, 10, 0],
      [15, 15, 0],
      [12, 9, 0.5],
      [2, 9, 0],
    ])
      for (let s = 0; s < 20; s++) {
        const grid = rectangleDivision(w, h, stretch, randomNew(`tile-${w}-${h}-${s}`));
        const rects = rectangles(w, h, grid);
        expect(rects.reduce((n, r) => n + r.w * r.h, 0)).toBe(w * h);
        for (const r of rects) {
          expect(r.w * r.h).toBeGreaterThan(1);
          for (let y = r.y; y < r.y + r.h; y++)
            for (let x = r.x; x < r.x + r.w; x++)
              expect(grid[y * w + x]).toBe(r.y * w + r.x);
        }
      }
  });

  it("deals fewer, larger rectangles as the base grid is stretched", () => {
    const count = (stretch: number): number => {
      let n = 0;
      for (let s = 0; s < 20; s++)
        n += rectangles(
          12,
          12,
          rectangleDivision(12, 12, stretch, randomNew(`s-${s}`)),
        ).length;
      return n;
    };
    // Measured 2026-12-11 on these seeds: 524 unstretched, 223 at 1.
    expect(count(1)).toBeLessThan(count(0) / 2);
  });

  it("deals upstream's division for a seed, transliterated", () => {
    // A pin of the division the hand-written Rectangles dealt before the
    // division moved here: a change to the draw order shows.
    const grid = rectangleDivision(7, 7, 0, randomNew("pin"));
    expect(
      rectangles(7, 7, grid)
        .map((r) => `${r.x},${r.y} ${r.w}x${r.h}`)
        .join(" "),
    ).toMatchInlineSnapshot(
      `"0,0 1x2 1,0 2x1 3,0 2x4 5,0 1x6 6,0 1x3 1,1 1x4 2,1 1x5 0,2 1x3 6,3 1x3 3,4 2x2 0,5 2x1 0,6 3x1 3,6 4x1"`,
    );
  });
});
