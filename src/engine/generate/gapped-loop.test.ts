/** One loop that leaves a share of the squares out (`gapped-loop.ts`), held to
 * being one loop, and its gaps to the share asked and to lying apart. */

import { expect, it } from "vitest";
import { randomNew, randomUpto } from "../random/index.ts";
import { blocksOf, foldBlock, type GappedLoop, growGappedLoop } from "./gapped-loop.ts";

/** The squares a walk along the lines passes before it is back where it began,
 * by the lines alone: 1 up, 2 right, 4 down, 8 left. */
function walked({ w, lines }: GappedLoop): number {
  const steps = [-w, 1, w, -1];
  const start = lines.findIndex((m) => m !== 0);
  let at = start;
  let from = -1;
  let n = 0;
  do {
    const d = [0, 1, 2, 3].find(
      (k) => (lines[at] & (1 << k)) !== 0 && k !== from,
    ) as number;
    at += steps[d];
    from = (d + 2) % 4;
    // Each line is drawn from both its squares.
    expect(lines[at] & (1 << from)).not.toBe(0);
    n++;
  } while (at !== start && n <= lines.length);
  return n;
}
const onLoop = ({ lines }: GappedLoop): number => lines.filter((m) => m !== 0).length;

it("grows one loop that leaves about the share asked out, few side by side", () => {
  const rs = randomNew("gapped");
  for (const [w, h] of [
    [6, 6],
    [7, 9],
    [10, 10],
  ]) {
    for (let i = 0; i < 20; i++) {
      const loop = growGappedLoop(w, h, 0.27, rs);
      expect(walked(loop)).toBe(onLoop(loop));
      const gaps = w * h - onLoop(loop);
      expect(Math.abs(gaps - 0.27 * w * h)).toBeLessThan(0.1 * w * h);
      const pairs = [...loop.lines.keys()].filter(
        (c) =>
          loop.lines[c] === 0 &&
          ((c % w < w - 1 && loop.lines[c + 1] === 0) || loop.lines[c + w] === 0),
      );
      expect(pairs.length).toBeLessThan(gaps / 2);
    }
  }
});

it("folds a block only where one loop is left, and back by a second fold", () => {
  const rs = randomNew("folds");
  const loop = growGappedLoop(8, 8, 0.27, rs);
  const blocks = blocksOf(8, 8);
  let folded = 0;
  let refused = 0;
  for (let i = 0; i < 2000; i++) {
    const a = blocks[randomUpto(rs, blocks.length)];
    const before = loop.lines.slice();
    if (!foldBlock(loop, a)) {
      expect(loop.lines).toEqual(before);
      refused++;
      continue;
    }
    folded++;
    expect(walked(loop)).toBe(onLoop(loop));
    if (i % 2 === 0) continue;
    expect(foldBlock(loop, a)).toBe(true);
    expect(loop.lines).toEqual(before);
  }
  expect(Math.min(folded, refused)).toBeGreaterThan(100);
});
