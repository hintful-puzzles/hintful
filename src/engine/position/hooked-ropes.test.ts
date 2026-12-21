/** The rope model's move, taut shapes and coming off, each case worked out
 * by hand from the table in the add-knots design. */

import { describe, expect, it } from "vitest";
import {
  clear,
  crossings,
  type HookedBoard,
  moveEnd,
  type Rope,
  tauten,
} from "./hooked-ropes.ts";

/** A grid of sockets `w` across and `h` down, socket `x + y * w` at (x, y). */
const grid = (w: number, h: number) =>
  Array.from({ length: w * h }, (_, s) => ({ x: s % w, y: Math.floor(s / w) }));

const at = (x: number, y: number) => x + y * 4;

/** A board on the 4 by 4 grid, `over` listing the pairs `[a, b]` where `a`
 * lies above `b`; the rest have the lower index above. */
function board(ropes: Rope[], over: [number, number][] = []): HookedBoard {
  const above = ropes.map((_, a) => ropes.map((_, b) => a < b));
  for (const [a, b] of over) {
    above[a][b] = true;
    above[b][a] = false;
  }
  return { sockets: grid(4, 4), ropes, above };
}

const moved = (b: HookedBoard, rope: number, end: 0 | 1, to: number): HookedBoard => {
  const after = moveEnd(b, { rope, end, to });
  if (typeof after === "string") throw new Error(`refused: ${after}`);
  return after;
};

const left = (b: HookedBoard) => b.ropes.flatMap((r, i) => (r === null ? [] : [i]));

describe("the owner's screenshots, replayed", () => {
  // Yellow (0) runs down from (1,1), hooked on red (1) and then blue (2), and
  // up to (2,1). Red runs from (0,2) to (1,3), blue from (3,2) to (2,3).
  const YELLOW = 0;
  const RED = 1;
  const BLUE = 2;
  const start = board([
    {
      ends: [at(1, 1), at(2, 1)],
      hooks: [
        { rope: RED, overLeg: 0 },
        { rope: BLUE, overLeg: 1 },
      ],
    },
    { ends: [at(0, 2), at(1, 3)], hooks: [{ rope: YELLOW, overLeg: 0 }] },
    { ends: [at(3, 2), at(2, 3)], hooks: [{ rope: YELLOW, overLeg: 1 }] },
  ]);

  it("lifts nothing off at the start: every rope is hooked", () => {
    expect(left(clear(start))).toEqual([YELLOW, RED, BLUE]);
  });

  it("moving yellow's end over red unhooks red, which comes off; blue's hook holds", () => {
    const after = moved(start, YELLOW, 0, at(0, 3));
    expect(after.ropes[RED]?.hooks).toEqual([]);
    expect(after.ropes[YELLOW]?.hooks).toEqual([{ rope: BLUE, overLeg: 1 }]);
    expect(after.above[RED][YELLOW]).toBe(true);
    expect(left(clear(after))).toEqual([YELLOW, BLUE]);
  });

  it("then moving blue's end over yellow frees both", () => {
    const second = clear(moved(start, YELLOW, 0, at(0, 3)));
    const after = moved(second, BLUE, 1, at(1, 1));
    expect(after.ropes[YELLOW]?.hooks).toEqual([]);
    expect(after.above[YELLOW][BLUE]).toBe(true);
    expect(left(clear(after))).toEqual([]);
  });
});

describe("a hook made and undone", () => {
  // A (0) runs down from (1,0) to (1,2), under B (1) across from (0,1) to (2,1).
  const start = board(
    [
      { ends: [at(1, 0), at(1, 2)], hooks: [] },
      { ends: [at(0, 1), at(2, 1)], hooks: [] },
    ],
    [[1, 0]],
  );

  it("a rope crossed by none above it comes off, and then the other", () => {
    expect(left(clear(start))).toEqual([]);
  });

  it("laying the end of the rope beneath back over the other hooks them", () => {
    const after = moved(start, 0, 1, at(0, 0));
    expect(after.ropes[0]?.hooks).toEqual([{ rope: 1, overLeg: 1 }]);
    expect(after.ropes[1]?.hooks).toHaveLength(1);
    expect(left(clear(after))).toEqual([0, 1]);
  });

  it("laying the over-leg back undoes the hook, and both come off", () => {
    const hooked = moved(start, 0, 1, at(0, 0));
    const after = moved(hooked, 0, 1, at(1, 2));
    expect(after.ropes[0]?.hooks).toEqual([]);
    expect(after.ropes[1]?.hooks).toEqual([]);
    expect(after.above[1][0]).toBe(true);
    expect(left(clear(after))).toEqual([]);
  });

  it("refuses to lay the under-leg over again, which would wind it round twice", () => {
    const hooked = moved(start, 0, 1, at(0, 0));
    expect(moveEnd(hooked, { rope: 0, end: 0, to: at(0, 2) })).toBe("winds");
  });

  it("a rope over the other, laid over it again, slides off it: no hook", () => {
    const over = board([
      { ends: [at(1, 0), at(1, 2)], hooks: [] },
      { ends: [at(0, 1), at(2, 1)], hooks: [] },
    ]);
    const after = moved(over, 0, 1, at(0, 0));
    expect(after.ropes[0]?.hooks).toEqual([]);
    expect(after.above[0][1]).toBe(true);
  });

  it("an end lifted over a rope it never crossed lies over it", () => {
    const apart = board(
      [
        { ends: [at(0, 0), at(0, 1)], hooks: [] },
        { ends: [at(1, 0), at(1, 3)], hooks: [] },
      ],
      [[1, 0]],
    );
    const after = moved(apart, 0, 1, at(2, 1));
    expect(after.ropes[0]?.hooks).toEqual([]);
    expect(after.above[0][1]).toBe(true);
  });

  it("refuses a socket that holds an end", () => {
    expect(moveEnd(start, { rope: 0, end: 1, to: at(2, 1) })).toBe("occupied");
  });
});

describe("the taut shape", () => {
  it("draws an unhooked rope straight between its sockets", () => {
    const b = board([{ ends: [at(0, 0), at(3, 3)], hooks: [] }]);
    expect(tauten(b)[0]).toEqual([
      { x: 0, y: 0 },
      { x: 3, y: 3 },
    ]);
  });

  it("puts a hook's contact where the four legs are shortest in all", () => {
    // Two V's caught in each other: A from (0,0) to (2,0), B from (0,2) to
    // (2,2). By symmetry the contact sits at (1,1).
    const b = board([
      { ends: [at(0, 0), at(2, 0)], hooks: [{ rope: 1, overLeg: 0 }] },
      { ends: [at(0, 2), at(2, 2)], hooks: [{ rope: 0, overLeg: 1 }] },
    ]);
    const [a] = tauten(b);
    expect(a?.[1].x).toBeCloseTo(1, 6);
    expect(a?.[1].y).toBeCloseTo(1, 6);
  });

  it("counts no crossing at a hook's shared contact", () => {
    const b = board([
      { ends: [at(0, 0), at(2, 0)], hooks: [{ rope: 1, overLeg: 0 }] },
      { ends: [at(0, 2), at(2, 2)], hooks: [{ rope: 0, overLeg: 1 }] },
    ]);
    const [s, t] = tauten(b);
    expect(crossings(s ?? [], t ?? [])).toEqual([]);
  });
});
