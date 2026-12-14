import { describe, expect, it } from "vitest";
import { dealtGraph } from "../position/graph-deal.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import { planarLayout } from "./planar.ts";
import { crossingPairs, type Line, linesOf } from "./points.ts";

function crossingFree(n: number, lines: readonly Line[]): void {
  const pos = planarLayout(n, lines);
  expect(pos).not.toBeNull();
  if (pos === null) return;
  expect(pos).toHaveLength(n);
  const keys = new Set(pos.map((p) => `${p.x},${p.y}`));
  expect(keys.size, "two points share a place").toBe(n);
  const pts = pos.map((p) => ({ x: p.x, y: p.y, d: 1 }));
  // The crossing pass counts an end on another line, so this also rules out a
  // point sitting on a line it is not an end of.
  expect(crossingPairs(pts, lines)).toEqual([]);
}

const dealtLines = (n: number, seed: string): readonly Line[] =>
  linesOf(
    dealtGraph({ graph: "joined", degree: 4, density: 3 }, n, randomNew(seed)).joined,
  );

describe("planarLayout", () => {
  it("lays every generated board out with no crossings", () => {
    let boards = 0;
    for (const n of [4, 5, 6, 8, 10, 15, 20, 25, 40, 60]) {
      for (let i = 0; i < 12; i++) {
        crossingFree(n, dealtLines(n, `planar-${n}-${i}`));
        boards++;
      }
    }
    expect(boards).toBe(120);
  });

  it("handles sparse, disconnected and edgeless graphs", () => {
    const rng = randomNew("planar-sparse");
    for (let i = 0; i < 40; i++) {
      const n = 4 + (i % 20);
      const all = dealtLines(n, `planar-sparse-${i}`);
      // Keep a random subset: forests, isolated vertices, several components.
      const kept = all.filter(() => randomUpto(rng, 3) !== 0);
      crossingFree(n, kept);
    }
    crossingFree(6, []);
    crossingFree(3, [{ a: 0, b: 1 }]);
  });

  it("refuses the two Kuratowski graphs", () => {
    const k5: Line[] = [];
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) k5.push({ a, b });
    expect(planarLayout(5, k5)).toBeNull();
    const k33: Line[] = [];
    for (let a = 0; a < 3; a++) for (let b = 3; b < 6; b++) k33.push({ a, b });
    expect(planarLayout(6, k33)).toBeNull();
    // ...and K5 minus an edge is planar.
    crossingFree(5, k5.slice(1));
  });
});
