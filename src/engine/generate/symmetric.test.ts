import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { symmetricDivision } from "./symmetric.ts";

/** Square `c` of a board `w` wide turned half a turn about center `p` of the
 * half grid between the rim, `2w - 1` across, or -1 off the board. */
function turned(w: number, h: number, c: number, p: number): number {
  const across = 2 * w - 1;
  // On the half grid with its rim, square (x, y) is at (2x + 1, 2y + 1) and
  // the center at (px, py): its image is at (2px - 2x - 1, 2py - 2y - 1).
  const [px, py] = [(p % across) + 1, Math.floor(p / across) + 1];
  const [ox, oy] = [px - (c % w) - 1, py - Math.floor(c / w) - 1];
  return ox < 0 || oy < 0 || ox >= w || oy >= h ? -1 : oy * w + ox;
}

/** Whether every square of part `p` is reached from its first edge to edge
 * within the part. The division refuses a part in pieces as upstream's
 * `check_complete` does, and no draw here makes one: none of 1,200 at 5x5,
 * 7x7 and 10x10 did with the refusal taken out, so it has no test of its
 * own, and a split this one sees is the refusal gone wrong. */
function joined(part: Int32Array, w: number, p: number): boolean {
  const cells = [...part.keys()].filter((c) => part[c] === p);
  const seen = new Set([cells[0]]);
  for (const c of seen)
    for (const d of [c - w, c + w, c % w > 0 ? c - 1 : -1, c % w < w - 1 ? c + 1 : -1])
      if (d >= 0 && d < part.length && part[d] === p) seen.add(d);
  return seen.size === cells.length;
}

describe("a division grown symmetric about its centers", () => {
  it("parts every square, each part joined and the same turned about its center", () => {
    let dealt = 0;
    for (const [w, h] of [
      [5, 5],
      [7, 7],
      [7, 5],
      [10, 10],
    ])
      for (let seed = 0; seed < 12; seed++) {
        const part = symmetricDivision(w, h, randomNew(`sym-${w}x${h}-${seed}`));
        if (part === null) continue;
        dealt++;
        const centers = new Set(part);
        expect(centers.size, `${w}x${h} #${seed}: one part`).toBeGreaterThanOrEqual(2);
        for (const p of centers)
          expect(joined(part, w, p), `${w}x${h} #${seed}: part ${p} in pieces`).toBe(
            true,
          );
        for (const [c, p] of part.entries()) {
          const o = turned(w, h, c, p);
          expect(
            o,
            `${w}x${h} #${seed}: square ${c} turned off the board`,
          ).toBeGreaterThanOrEqual(0);
          expect(part[o]).toBe(p);
        }
      }
    // A pass that leaves a square out is drawn again; most are kept.
    expect(dealt).toBeGreaterThanOrEqual(36);
  });

  it("keeps the wiggliest of its passes: each board holds a part that is no rectangle", () => {
    for (let seed = 0; seed < 8; seed++) {
      const part = symmetricDivision(7, 7, randomNew(`wig-${seed}`));
      if (part === null) throw new Error(`7x7 #${seed}: no division kept`);
      const bent = [...new Set(part)].some((p) => {
        const cells = [...part.keys()].filter((c) => part[c] === p);
        const xs = cells.map((c) => c % 7);
        const ys = cells.map((c) => Math.floor(c / 7));
        const box =
          (Math.max(...xs) - Math.min(...xs) + 1) *
          (Math.max(...ys) - Math.min(...ys) + 1);
        return box !== cells.length;
      });
      expect(bent, `7x7 #${seed}: every part a rectangle`).toBe(true);
    }
  });
});
