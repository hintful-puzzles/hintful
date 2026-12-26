import { describe, expect, it } from "vitest";
import { pentominoOf } from "../board/pentominoes.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { cutToOnce, OFF_BOARD } from "./cut-division.ts";
import { pentominoDivision } from "./pentomino-division.ts";

/** The parts a cut of a division of a `w` by `h` grid leaves, `null` for none. */
function cut(w: number, h: number, seed: string) {
  const sp = describedSpace([], w, h);
  const rs = randomNew(seed);
  const whole = pentominoDivision(sp, rs, false);
  return { sp, whole, part: cutToOnce(sp, whole, (G) => pentominoOf(w, G), rs) };
}

/** The groups of the cells `on` holds of. */
function groups(sp: ReturnType<typeof cut>["sp"], on: (c: number) => boolean) {
  const left = new Set(sp.cells.filter(on));
  const out: number[][] = [];
  for (const from of left) {
    const G = [from];
    left.delete(from);
    for (const c of G) for (const o of sp.adj4[c]) if (left.delete(o)) G.push(o);
    out.push(G);
  }
  return out;
}

describe("a division cut to each shape once", () => {
  const cuts = Array.from({ length: 40 }, (_, s) => cut(8, 10, `c${s}`));
  const kept = cuts.flatMap(({ sp, whole, part }) =>
    part === null ? [] : [{ sp, whole, part }],
  );

  it("leaves whole pieces, no two of one shape", () => {
    // About half of the divisions at this size can be cut.
    expect(kept.length).toBeGreaterThan(8);
    for (const { sp, whole, part } of kept) {
      const pieces = new Map<number, number[]>();
      for (const c of sp.cells)
        if (part[c] !== OFF_BOARD) {
          expect(part[c]).toBe(whole[c]);
          pieces.set(part[c], [...(pieces.get(part[c]) ?? []), c]);
        }
      const shapes = [...pieces.values()].map((G) => pentominoOf(sp.w, G));
      expect(Math.min(...shapes)).toBeGreaterThanOrEqual(0);
      expect(new Set(shapes).size).toBe(shapes.length);
    }
  });

  it("refuses a division that has each shape once already", () => {
    const small = Array.from({ length: 12 }, (_, s) => cut(5, 5, `s${s}`));
    for (const { whole, part } of small)
      if (part !== null) expect(part).not.toEqual(whole);
    expect(small.filter(({ part }) => part === null).length).toBeGreaterThan(0);
  });

  it("leaves one board, round no hole, that reaches every side of the grid", () => {
    for (const { sp, part } of kept) {
      const { w, h } = sp;
      expect(groups(sp, (c) => part[c] !== OFF_BOARD)).toHaveLength(1);
      const onRim = (c: number) =>
        c % w === 0 || c % w === w - 1 || c < w || c >= w * (h - 1);
      for (const G of groups(sp, (c) => part[c] === OFF_BOARD))
        expect(G.some(onRim)).toBe(true);
      const on = sp.cells.filter((c) => part[c] !== OFF_BOARD);
      expect(Math.min(...on.map((c) => c % w))).toBe(0);
      expect(Math.max(...on.map((c) => c % w))).toBe(w - 1);
      expect(on[0]).toBeLessThan(w);
      expect(on[on.length - 1]).toBeGreaterThanOrEqual(w * (h - 1));
    }
  });
});
