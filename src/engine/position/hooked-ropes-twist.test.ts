/** A pair's contacts drawn as a twist: how many times the ropes cross in it,
 * which lies over at each crossing, and the room a coil needs. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import type { Hook, HookedBoard } from "./hooked-ropes.ts";
import { tauten } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import {
  allRoomy,
  mostCrossingsAtOneSpot,
  type Twist,
  twistedStrands,
  twistsOf,
} from "./hooked-ropes-twist.ts";

const at = (x: number, y: number) => x + y * 4;
const hook = (id: number, rope: number, overLeg: 0 | 1): Hook => ({
  id,
  rope,
  overLeg,
});

/** Two ropes on a 4 by 4 grid, the second over the first. */
const pair = (
  a: readonly [number, number],
  aHooks: Hook[],
  b: readonly [number, number],
  bHooks: Hook[],
): HookedBoard => ({
  sockets: socketGrid(4, 16),
  ropes: [
    { ends: a, hooks: aHooks },
    { ends: b, hooks: bHooks },
  ],
  above: [
    [false, false],
    [true, false],
  ],
});

/** Whether the first rope lies over at each of `t`'s crossings in turn. */
const overs = (t: Twist): boolean[] =>
  t.tops[0].filter((top, i, all): top is boolean => top !== null && top !== all[i - 1]);

// The first rope laid from (1,0) back over the second, across at y = 1, to
// (0,0): a hook. Then its first end round the second again, to (0,2): a
// coil of two.
const HOOKED = pair(
  [at(1, 0), at(0, 0)],
  [hook(0, 1, 1)],
  [at(0, 1), at(2, 1)],
  [hook(0, 0, 1)],
);
const COILED = pair(
  [at(0, 2), at(0, 0)],
  [hook(0, 1, 0), hook(1, 1, 1)],
  [at(0, 1), at(2, 1)],
  [hook(1, 0, 1), hook(0, 0, 0)],
);
// Two diagonals hooked where they cross: each leaves on the side the other
// came in by.
const CROSSED = pair(
  [at(0, 0), at(3, 3)],
  [hook(0, 1, 0)],
  [at(3, 0), at(0, 3)],
  [hook(0, 0, 1)],
);

describe("a twist", () => {
  it("crosses a hook's two ropes twice, each over once", () => {
    const [t] = twistsOf(HOOKED, tauten(HOOKED));
    expect(t.contacts).toBe(1);
    expect(t.crossings).toBe(2);
    expect(overs(t)).toEqual([false, true]);
  });

  it("crosses a coil of two three times, over and under in turn", () => {
    const [t] = twistsOf(COILED, tauten(COILED));
    expect(t.contacts).toBe(2);
    expect(t.crossings).toBe(3);
    expect(overs(t)).toEqual([true, false, true]);
  });

  it("crosses once more where the ropes leave on the sides they came in by", () => {
    const [t] = twistsOf(CROSSED, tauten(CROSSED));
    expect(t.crossings).toBe(3);
    // The third lies as the second.
    expect(overs(t)).toEqual([true, false]);
  });

  it("draws each rope from its first peg through its twists to its second", () => {
    const shapes = tauten(COILED);
    for (const [r, strand] of twistedStrands(COILED, shapes).entries()) {
      const rope = COILED.ropes[r];
      if (strand === null || rope === null) throw new Error("a rope off");
      expect(strand.at[0]).toEqual(COILED.sockets[rope.ends[0]]);
      expect(strand.at[strand.at.length - 1]).toEqual(COILED.sockets[rope.ends[1]]);
      expect(strand.over).toHaveLength(strand.at.length - 1);
    }
    // Its own crossings are never at one spot.
    expect(mostCrossingsAtOneSpot(COILED, shapes)).toBe(1);
  });
});

describe("room", () => {
  it("is had by a coil with its neighbors a coil's length off", () => {
    expect(allRoomy(COILED, tauten(COILED))).toBe(true);
  });

  it("is lacking for a coil whose end is a hole from it", () => {
    const cramped = pair(
      [at(1, 1), at(0, 0)],
      [hook(0, 1, 0), hook(1, 1, 1)],
      [at(0, 1), at(2, 1)],
      [hook(1, 0, 1), hook(0, 0, 0)],
    );
    expect(allRoomy(cramped, tauten(cramped))).toBe(false);
  });

  it("binds no single hook, which is drawn shorter where it has none", () => {
    let squeezed = 0;
    for (let seed = 0; seed < 20; seed++) {
      const board = hookedStart(
        { w: 4, h: 4, ropes: 3, moves: 16, line: [3, 6], budget: 500 },
        randomNew(`squeezed ${seed}`),
      );
      for (const t of twistsOf(board, tauten(board)))
        if (t.half < t.reach) {
          expect(t.contacts).toBe(1);
          squeezed++;
        }
    }
    expect(squeezed).toBeGreaterThan(0);
  });
});
