import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { unlikeAreas } from "./unlike-areas.ts";

/** Each region of `g`, the squares side by side holding one value, as its
 * value and its size. */
function regions(sp: ReturnType<typeof describedSpace>, g: ArrayLike<number>) {
  const seen = new Set<number>();
  const out: { value: number; size: number }[] = [];
  for (const from of sp.cells) {
    if (seen.has(from)) continue;
    const area = [from];
    seen.add(from);
    for (let i = 0; i < area.length; i++)
      for (const o of sp.adj4[area[i]])
        if (!seen.has(o) && g[o] === g[from]) {
          seen.add(o);
          area.push(o);
        }
    out.push({ value: g[from], size: area.length });
  }
  return out;
}

describe("regions unlike their neighbors", () => {
  it("number every square by its region's size, at most the largest asked", () => {
    for (const [w, h, most] of [
      [7, 9, 9],
      [2, 2, 3],
      [1, 5, 5],
      [9, 9, 9],
    ]) {
      const sp = describedSpace([], w, h);
      let lone = 0;
      let all = 0;
      for (let seed = 0; seed < 20; seed++) {
        const got = regions(sp, unlikeAreas(sp, most, randomNew(`unlike-${seed}`)));
        for (const r of got) {
          // Two side by side of one size would read as one region of twice it.
          expect(r.size).toBe(r.value);
          expect(r.size).toBeLessThanOrEqual(most);
          all++;
          if (r.size === 1) lone++;
        }
      }
      // Lone squares are joined where they fit, so a large grid keeps few
      // (a 2x2's three and one leaves one of two).
      if (sp.cells.length > 4) expect(lone * 4).toBeLessThan(all);
    }
  });
});
