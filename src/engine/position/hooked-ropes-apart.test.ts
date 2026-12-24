/** Crossings that pile up in one spot, spread in play. */

import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import { spreadApart } from "./hooked-ropes-apart.ts";
import type { Line, Tangle } from "./hooked-ropes-sweep.ts";
import { crossedAt, setOver } from "./hooked-ropes-sweep.ts";

/** The lines `lines`, the first over the second at `over[0]`, and so on, in
 * the order their crossings come. */
function tangle(lines: Point[][], over: readonly boolean[]): Tangle {
  let next = 0;
  const made = lines.map(
    (pts): Line => ({ pts: [...pts], ids: pts.slice(1).map(() => next++) }),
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
          return f === null
            ? []
            : [{ a, b, x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) }];
        }),
      ),
    ),
  );
}

/** How near the two nearest crossings of `t` lie. */
const nearest = (t: Tangle): number => {
  const at = met(t);
  return Math.min(
    ...at.flatMap((p, i) =>
      at.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y)),
    ),
  );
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
    spreadApart(t, new Set([0]), (_, p) => p);
    expect(nearest(t)).toBeGreaterThan(2 * before);
    expect(nearest(t)).toBeGreaterThan(0.12);
  });

  it("lie as they lay after a move of none of them", () => {
    const t = piled();
    spreadApart(t, new Set(), (_, p) => p);
    expect(t.lines.map((l) => l?.pts)).toEqual(piled().lines.map((l) => l?.pts));
  });
});
