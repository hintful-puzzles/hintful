/** Crossings that pile up in one spot, spread in play. */

import { describe, expect, it } from "vitest";
import { between, distance } from "../../board/plane.ts";
import type { Point } from "../../contract/types.ts";
import { spreadApart } from "./apart.ts";
import { crossedAt } from "./geometry.ts";
import { type Line, setOver, type Tangle } from "./sweep.ts";

/** The lines `lines`, the first over the second at `over[0]`, and so on, in
 * the order their crossings come. */
function tangle(lines: Point[][], over: readonly boolean[]): Tangle {
  let next = 0;
  const made = lines.map(
    (pts, rope): Line => ({ rope, pts: [...pts], ids: pts.slice(1).map(() => next++) }),
  );
  const t: Tangle = {
    lines: made,
    over: new Map(),
    last: { x: 7, y: 9 },
    next,
    undo: null,
  };
  let n = 0;
  for (const { a, b } of met(t)) setOver(t, a, b, over[n++]);
  return t;
}

/** Where the ropes of `t` cross, and which segments there. */
function met({ lines }: Tangle): (Point & { a: number; b: number })[] {
  const all = lines.map((l) => l as Line);
  return all.flatMap((s, r) =>
    all.slice(r + 1).flatMap((u) =>
      s.ids.flatMap((a, i) =>
        u.ids.flatMap((b, j) => {
          const [p, q] = [s.pts[i], s.pts[i + 1]];
          const f = crossedAt(p, q, u.pts[j], u.pts[j + 1]);
          return f === null ? [] : [{ a, b, ...between(p, q, f) }];
        }),
      ),
    ),
  );
}

/** How near the two nearest crossings of `t` lie. */
const nearest = (t: Tangle): number => {
  const at = met(t);
  return Math.min(...at.flatMap((p, i) => at.slice(i + 1).map((q) => distance(p, q))));
};

describe("three ropes in one spot", () => {
  /** The owner's playtest: two ropes hooked where a third runs through, "not
   * clear what's on top". */
  const piled = () =>
    tangle(
      [
        [
          { x: 2, y: 3 },
          { x: 5.27, y: 6.13 },
          { x: 7, y: 6 },
        ],
        [
          { x: 5, y: 4 },
          { x: 6, y: 9 },
        ],
        [
          { x: 4, y: 9 },
          { x: 5.31, y: 6.01 },
          { x: 6, y: 7 },
        ],
      ],
      [true, true, false, true, true, true],
    );

  it("are moved apart", () => {
    const t = piled();
    const before = nearest(t);
    expect(before).toBeLessThan(0.1);
    spreadApart(t, new Set([0]));
    expect(nearest(t)).toBeGreaterThan(2 * before);
    expect(nearest(t)).toBeGreaterThan(0.12);
  });

  it("lie as they lay after a move of none of them", () => {
    const t = piled();
    spreadApart(t, new Set());
    expect(t.lines.map((l) => l?.pts)).toEqual(piled().lines.map((l) => l?.pts));
  });
});
