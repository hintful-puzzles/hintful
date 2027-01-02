/**
 * The inside of a region as a board's marks hold it (`opensRegions`,
 * `regionsHeld`): no wall stands inside one, so its open edges are known
 * the moment the region is, and no technique is offered them.
 */
import { describe, expect, it } from "vitest";
import { CellMarks } from "./cell-marks.ts";
import { describedSpace } from "./describe-runtime.ts";
import { opensRegions, regionsHeld } from "./described-rules.ts";

const WALL = 1;
const NONE = 2;
/** Squares `0 1 2` over `3 4 5`, in regions of four squares. */
const sp = describedSpace([], 3, 2);
const full = (group: readonly number[]) => group.length <= 4;

/** The edge between squares `a` and `b`. */
const between = (a: number, b: number): number => {
  const e = sp.edges.find(
    (k) =>
      Math.min(sp.edgeEnds[2 * k], sp.edgeEnds[2 * k + 1]) === a &&
      Math.max(sp.edgeEnds[2 * k], sp.edgeEnds[2 * k + 1]) === b,
  );
  if (e === undefined) throw new Error(`no edge between ${a} and ${b}`);
  return e;
};

/** What the marks hold after `placed`, in order, on a board drawing `drawn`. */
const marksAfter = (
  placed: readonly (readonly [edge: number, value: number])[],
  drawn: readonly number[] = [],
): CellMarks => {
  const grid = new Uint8Array(sp.edges.length);
  const m = new CellMarks(sp, 0b110, grid, null, "edge");
  m.placing = [opensRegions(full, WALL, NONE, (e) => drawn.includes(e))];
  m.seed(grid);
  for (const [e, v] of placed) m.place(e, v);
  return m;
};

describe("the inside of a region", () => {
  const joined = [
    [between(0, 1), NONE],
    [between(0, 3), NONE],
    [between(1, 4), NONE],
  ] as const;

  it("is open once its squares are joined round it", () => {
    expect(marksAfter(joined.slice(0, 2)).grid[between(3, 4)]).toBe(0);
    const m = marksAfter(joined);
    expect(m.grid[between(3, 4)]).toBe(NONE);
    // An edge out of the region is still to decide.
    expect(m.grid[between(1, 2)]).toBe(0);
  });

  it("is open once walls close it off, where it holds a region and no more", () => {
    const walls = [
      [between(1, 2), WALL],
      [between(4, 5), WALL],
    ] as const;
    expect(marksAfter(walls.slice(0, 1)).grid[between(0, 1)]).toBe(0);
    const m = marksAfter(walls);
    for (const [a, b] of [
      [0, 1],
      [3, 4],
      [0, 3],
      [1, 4],
      [2, 5],
    ])
      expect(m.grid[between(a, b)], `${a}-${b}`).toBe(NONE);
  });

  it("leaves a wall the player drew there for them to take away", () => {
    const wrong = between(3, 4);
    expect(marksAfter(joined, [wrong]).grid[wrong]).toBe(0);
  });

  it("reads the same off a whole board", () => {
    for (const placed of [
      joined,
      [
        [between(1, 2), WALL],
        [between(4, 5), WALL],
      ] as const,
    ]) {
      const values = new Uint8Array(sp.edges.length);
      for (const [e, v] of placed) values[e] = v;
      expect([...regionsHeld(values, sp, full, WALL, NONE)]).toEqual([
        ...marksAfter(placed).grid,
      ]);
    }
  });
});
