import { describe, expect, it } from "vitest";
import { PENTOMINO_LETTERS, pentominoOf } from "../board/pentominoes.ts";
import { randomNew } from "../random/index.ts";
import { describedSpace } from "../solve/describe-runtime.ts";
import { pentominoDivision } from "./pentomino-division.ts";

/** A division drawn on a `w` by `h` board, and each part's cells. */
function drawn(w: number, h: number, seed: string) {
  const sp = describedSpace([], w, h);
  const part = pentominoDivision(sp, randomNew(seed));
  const cells = new Map<number, number[]>();
  for (const c of sp.cells) cells.set(part[c], [...(cells.get(part[c]) ?? []), c]);
  const shape = new Map([...cells].map(([id, own]) => [id, pentominoOf(w, own)]));
  return { sp, shape: sp.cells.map((c) => shape.get(part[c]) ?? -1), part, cells };
}

const BOARDS = [
  [5, 5],
  [6, 10],
  [10, 10],
].flatMap(([w, h]) =>
  Array.from({ length: 12 }, (_, s) => ({ w, h, ...drawn(w, h, `p${s}`) })),
);

describe("a division into pentominoes", () => {
  it("covers the board with pentominoes, and deals every shape", () => {
    for (const { w, h, cells, shape } of BOARDS) {
      expect(cells.size).toBe((w * h) / 5);
      expect(Math.min(...shape)).toBeGreaterThanOrEqual(0);
    }
    expect(new Set(BOARDS.flatMap((b) => b.shape)).size).toBe(PENTOMINO_LETTERS.length);
  });

  it("lays no two of one shape side by side", () => {
    for (const { sp, part, shape } of BOARDS) {
      const alike = sp.edges.filter((e) => {
        const [a, b] = [sp.edgeEnds[2 * e], sp.edgeEnds[2 * e + 1]];
        return part[a] !== part[b] && shape[a] === shape[b];
      });
      expect(alike).toEqual([]);
    }
  });

  it("refuses a board five does not divide", () => {
    expect(() => pentominoDivision(describedSpace([], 6, 6), randomNew("x"))).toThrow(
      /cannot tile/,
    );
  });
});
