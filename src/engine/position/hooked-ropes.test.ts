/** The rope model's move, taut shapes and free ropes, each case worked out
 * by hand from the table in the add-knots design. */

import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import {
  crossings,
  type Hook,
  type HookedBoard,
  moveEnd,
  type Rope,
  tauten,
} from "./hooked-ropes.ts";
import { drained } from "./hooked-ropes-search.ts";

/** A grid of sockets `w` across and `h` down, socket `x + y * w` at (x, y). */
const grid = (w: number, h: number) =>
  Array.from({ length: w * h }, (_, s) => ({ x: s % w, y: Math.floor(s / w) }));

const hook = (id: number, rope: number, overLeg: 0 | 1): Hook => ({
  id,
  rope,
  overLeg,
});

/** A board on a `w` by `w` grid, `over` listing the pairs `[a, b]` where
 * `a` lies above `b`; the rest have the lower index above. */
function board(w: number, ropes: Rope[], over: [number, number][] = []): HookedBoard {
  const above = ropes.map((_, a) => ropes.map((_, b) => a < b));
  for (const [a, b] of over) {
    above[a][b] = true;
    above[b][a] = false;
  }
  return { sockets: grid(w, w), ropes, above };
}

const moved = (b: HookedBoard, rope: number, end: 0 | 1, to: number): HookedBoard => {
  const after = moveEnd(b, { rope, end, to });
  if (typeof after === "string") throw new Error(`refused: ${after}`);
  return after;
};

/** `b` with each free rope taken out, again until none is free. */
const drain = (b: HookedBoard) => drained(b, tauten).left;

const left = (b: HookedBoard) => b.ropes.flatMap((r, i) => (r === null ? [] : [i]));

/** Rope `r`'s contacts as the rope each is on and its over-leg, in order. */
const legs = (b: HookedBoard, r: number) =>
  b.ropes[r]?.hooks.map(({ rope, overLeg }) => [rope, overLeg]);

/** How far each contact lies from the middle of the four points its two
 * ropes run on to, where it is a knot of its own. */
const offMiddle = (b: HookedBoard, shapes: ReturnType<typeof tauten>): number[] =>
  b.ropes.flatMap((rope, r) =>
    (rope?.hooks ?? []).flatMap(({ id, rope: other }, i) => {
      if (other < r) return [];
      const [mine, theirs] = [shapes[r], shapes[other]] as (readonly Point[])[];
      const j = (b.ropes[other] as Rope).hooks.findIndex((h) => h.id === id);
      const on = [mine[i], mine[i + 2], theirs[j], theirs[j + 2]];
      const mid = (of: (p: Point) => number) => on.reduce((t, p) => t + of(p), 0) / 4;
      const c = mine[i + 1];
      return [Math.hypot(mid((p) => p.x) - c.x, mid((p) => p.y) - c.y)];
    }),
  );

describe("the owner's screenshots, replayed", () => {
  // Yellow (0) runs down from (1,1), hooked on red (1) and then blue (2), and
  // up to (2,1). Red runs from (0,2) to (1,3), blue from (3,2) to (2,3).
  const YELLOW = 0;
  const RED = 1;
  const BLUE = 2;
  const at = (x: number, y: number) => x + y * 4;
  const start = board(4, [
    { ends: [at(1, 1), at(2, 1)], hooks: [hook(0, RED, 0), hook(1, BLUE, 1)] },
    { ends: [at(0, 2), at(1, 3)], hooks: [hook(0, YELLOW, 0)] },
    { ends: [at(3, 2), at(2, 3)], hooks: [hook(1, YELLOW, 1)] },
  ]);

  it("frees nothing at the start: every rope is hooked", () => {
    expect(left(drain(start))).toEqual([YELLOW, RED, BLUE]);
  });

  it("moving yellow's end over red unhooks red, which is free; blue's hook holds", () => {
    const after = moved(start, YELLOW, 0, at(0, 3));
    expect(after.ropes[RED]?.hooks).toEqual([]);
    expect(after.ropes[YELLOW]?.hooks).toEqual([hook(0, BLUE, 1)]);
    expect(after.ropes[BLUE]?.hooks).toEqual([hook(0, YELLOW, 1)]);
    expect(after.above[RED][YELLOW]).toBe(true);
    expect(left(drain(after))).toEqual([YELLOW, BLUE]);
  });

  it("then moving blue's end over yellow frees both", () => {
    const second = drain(moved(start, YELLOW, 0, at(0, 3)));
    const after = moved(second, BLUE, 1, at(1, 1));
    expect(after.ropes[YELLOW]?.hooks).toEqual([]);
    expect(after.above[YELLOW][BLUE]).toBe(true);
    expect(left(drain(after))).toEqual([]);
  });
});

describe("a hook made and undone", () => {
  const at = (x: number, y: number) => x + y * 4;
  // A (0) runs down from (1,0) to (1,2), under B (1) across from (0,1) to (2,1).
  const start = board(
    4,
    [
      { ends: [at(1, 0), at(1, 2)], hooks: [] },
      { ends: [at(0, 1), at(2, 1)], hooks: [] },
    ],
    [[1, 0]],
  );

  it("a rope crossed by none above it is free, and then the other", () => {
    expect(left(drain(start))).toEqual([]);
  });

  it("laying the end of the rope beneath back over the other hooks them", () => {
    const after = moved(start, 0, 1, at(0, 0));
    expect(after.ropes[0]?.hooks).toEqual([hook(0, 1, 1)]);
    expect(legs(after, 1)).toEqual([[0, 1]]);
    expect(left(drain(after))).toEqual([0, 1]);
  });

  it("winds A round B twice wherever the coil lies", () => {
    const hooked = moved(start, 0, 1, at(0, 0));
    // A's first end round B once more, next to B's peg: the coil is drawn
    // shorter there, not refused.
    const twice = moved(hooked, 0, 0, at(1, 1));
    expect(twice.ropes[0]?.hooks).toHaveLength(2);
  });

  it("laying the over-leg back undoes the hook, and both are free", () => {
    const hooked = moved(start, 0, 1, at(0, 0));
    const after = moved(hooked, 0, 1, at(1, 2));
    expect(after.ropes[0]?.hooks).toEqual([]);
    expect(after.ropes[1]?.hooks).toEqual([]);
    expect(after.above[1][0]).toBe(true);
    expect(left(drain(after))).toEqual([]);
  });

  it("a rope over the other, laid over it again, slides off it: no hook", () => {
    const over = board(4, [
      { ends: [at(1, 0), at(1, 2)], hooks: [] },
      { ends: [at(0, 1), at(2, 1)], hooks: [] },
    ]);
    const after = moved(over, 0, 1, at(0, 0));
    expect(after.ropes[0]?.hooks).toEqual([]);
    expect(after.above[0][1]).toBe(true);
  });

  it("an end lifted over a rope it never crossed lies over it", () => {
    const apart = board(
      4,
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

describe("a coil: the under-leg of a hook laid over again", () => {
  const at = (x: number, y: number) => x + y * 5;
  // B (1) runs across from (0,2) to (4,2); A (0) down from (2,0) to (2,4),
  // under it. A's second end laid at (1,0) hooks A on B, its second leg over.
  const hooked = moved(
    board(
      5,
      [
        { ends: [at(2, 0), at(2, 4)], hooks: [] },
        { ends: [at(0, 2), at(4, 2)], hooks: [] },
      ],
      [[1, 0]],
    ),
    0,
    1,
    at(1, 0),
  );

  it("winds A round B again beside the hook, its first leg over", () => {
    expect(legs(hooked, 0)).toEqual([[1, 1]]);
    const coiled = moved(hooked, 0, 0, at(3, 4));
    expect(coiled.ropes[0]?.hooks).toEqual([hook(0, 1, 0), hook(1, 1, 1)]);
    expect(coiled.ropes[1]?.hooks.map((h) => h.rope)).toEqual([0, 0]);
    expect(left(drain(coiled))).toEqual([0, 1]);
  });

  it("draws both ropes straight through one point, where they cross", () => {
    const [a, b] = tauten(moved(hooked, 0, 0, at(3, 4)));
    // A runs from (3,4) to (1,0) and B along y = 2: they meet at (2,2).
    for (const c of [...(a ?? []).slice(1, -1), ...(b ?? []).slice(1, -1)]) {
      expect(c.x).toBeCloseTo(2, 4);
      expect(c.y).toBeCloseTo(2, 4);
    }
  });

  it("laying the first leg back over B unwinds one turn, and the hook holds", () => {
    const coiled = moved(hooked, 0, 0, at(3, 4));
    const after = moved(coiled, 0, 0, at(2, 0));
    expect(after.ropes[0]?.hooks).toEqual([hook(0, 1, 1)]);
    expect(legs(after, 1)).toEqual([[0, legs(hooked, 1)?.[0][1]]]);
  });
});

describe("a rope caught on two at once", () => {
  const at = (x: number, y: number) => x + y * 5;
  // B (1) across at y = 1 and C (2) across at y = 3, both over A (0), which
  // runs down from (2,0) to (2,4). A's second end laid at (3,2) hooks it on
  // C; laid then at (3,0), back over B, it hooks on B too, where it crossed
  // B: before the hook on C.
  const start = board(
    5,
    [
      { ends: [at(2, 0), at(2, 4)], hooks: [] },
      { ends: [at(0, 1), at(4, 1)], hooks: [] },
      { ends: [at(0, 3), at(4, 3)], hooks: [] },
    ],
    [
      [1, 0],
      [2, 0],
    ],
  );
  const onC = moved(start, 0, 1, at(3, 2));
  const both = moved(onC, 0, 1, at(3, 0));

  it("holds A's hooks in the order it reached them", () => {
    expect(legs(onC, 0)).toEqual([[2, 1]]);
    expect(legs(both, 0)).toEqual([
      [1, 1],
      [2, 1],
    ]);
    expect(legs(both, 1)?.map(([r]) => r)).toEqual([0]);
    expect(left(drain(both))).toEqual([0, 1, 2]);
  });

  it("rests each contact in the middle of what its ropes run on to", () => {
    const off = offMiddle(both, tauten(both));
    expect(off).toHaveLength(2);
    for (const d of off) expect(d).toBeLessThan(1e-9);
  });

  it("laying A's end back across the pair it holds frees it from both", () => {
    // C sags up toward B, and the end laid back to (3,4) crosses both.
    const back = moved(both, 0, 1, at(3, 4));
    expect(back.ropes.map((r) => r?.hooks)).toEqual([[], [], []]);
    expect(back.above[1][0] && back.above[2][0]).toBe(true);
    expect(left(drain(back))).toEqual([]);
  });
});

describe("a crossing a move brings about", () => {
  const at = (x: number, y: number) => x + y * 6;

  it("lies under a rope that swept over its socket", () => {
    // A (0) hangs from (2,0) and (3,0), hooked on B (1), which it pulls up
    // clear of D (2), standing from (2,2) to (2,4) over B. A's over-leg laid
    // back to (3,4) lets B go: B springs straight along y = 3, across D's
    // socket at (2,2), and lies over D.
    const start = board(
      6,
      [
        { ends: [at(2, 0), at(3, 0)], hooks: [hook(0, 1, 1)] },
        { ends: [at(0, 3), at(4, 3)], hooks: [hook(0, 0, 0)] },
        { ends: [at(2, 2), at(2, 4)], hooks: [] },
      ],
      [[2, 1]],
    );
    const [, bentB, d] = tauten(start);
    expect(crossings(bentB ?? [], d ?? [])).toEqual([]);
    const after = moved(start, 0, 1, at(3, 4));
    expect(after.ropes[1]?.hooks).toEqual([]);
    expect(after.above[1][2]).toBe(true);
  });

  it("lies under a rope whose bend a hook swept across it", () => {
    // A (0) runs up from (2,5) to (2,1), under B (1) across y = 2 and over
    // D (2) along y = 3, which lies over B. A's end laid at (3,5) hooks B
    // and pulls its bend down across D, over it.
    const start = board(
      6,
      [
        { ends: [at(2, 5), at(2, 1)], hooks: [] },
        { ends: [at(0, 2), at(5, 2)], hooks: [] },
        { ends: [at(0, 3), at(5, 3)], hooks: [] },
      ],
      [
        [1, 0],
        [2, 1],
      ],
    );
    const after = moved(start, 0, 1, at(3, 5));
    expect(legs(after, 1)).toEqual([[0, 0]]);
    const [, b, d] = tauten(after);
    expect(crossings(b ?? [], d ?? [])).toHaveLength(2);
    expect(after.above[1][2]).toBe(true);
  });
});

describe("the taut shape", () => {
  const at = (x: number, y: number) => x + y * 4;

  it("draws an unhooked rope straight between its sockets", () => {
    const b = board(4, [{ ends: [at(0, 0), at(3, 3)], hooks: [] }]);
    expect(tauten(b)[0]).toEqual([
      { x: 0, y: 0 },
      { x: 3, y: 3 },
    ]);
  });

  it("rests a hook in the middle of its four pegs", () => {
    // Two V's caught in each other: A from (0,0) to (2,0), B from (0,2) to
    // (2,2). By symmetry the contact sits at (1,1).
    const b = board(4, [
      { ends: [at(0, 0), at(2, 0)], hooks: [hook(0, 1, 0)] },
      { ends: [at(0, 2), at(2, 2)], hooks: [hook(0, 0, 1)] },
    ]);
    const [a] = tauten(b);
    expect(a?.[1].x).toBeCloseTo(1, 6);
    expect(a?.[1].y).toBeCloseTo(1, 6);
  });

  it("rests a hook clear of a peg its rope could slide down to", () => {
    // B's first end (1,1) lies on the straight way from A's end to A's
    // other: ropes drawn as short as they go close onto it.
    const b = board(4, [
      { ends: [at(1, 0), at(1, 2)], hooks: [hook(0, 1, 0)] },
      { ends: [at(1, 1), at(3, 1)], hooks: [hook(0, 0, 1)] },
    ]);
    expect(tauten(b)[0]?.[1]).toEqual({ x: 1.5, y: 1 });
  });

  it("counts no crossing at a hook's shared contact", () => {
    const b = board(4, [
      { ends: [at(0, 0), at(2, 0)], hooks: [hook(0, 1, 0)] },
      { ends: [at(0, 2), at(2, 2)], hooks: [hook(0, 0, 1)] },
    ]);
    const [s, t] = tauten(b);
    expect(crossings(s ?? [], t ?? [])).toEqual([]);
  });

  it("refuses a contact that is not one pair's", () => {
    const b = board(4, [
      { ends: [at(0, 0), at(2, 0)], hooks: [hook(0, 1, 0)] },
      { ends: [at(0, 2), at(2, 2)], hooks: [] },
    ]);
    expect(() => tauten(b)).toThrow(/contact 0/);
  });
});

describe("an end or a path exactly on a line", () => {
  const at = (x: number, y: number) => x + y * 4;
  // B (1) runs along y = 1 through the hole at (1,1).
  const across: Rope = { ends: [at(0, 1), at(3, 1)], hooks: [] };

  it("carried off a line, crosses it only where it goes to its other side", () => {
    // A's peg is on B's line, its rope below, under B.
    const start = board(
      4,
      [{ ends: [at(1, 1), at(1, 3)], hooks: [] }, across],
      [[1, 0]],
    );
    const [a, b] = tauten(start) as Point[][];
    expect(crossings(a, b)).toEqual([]);
    expect(moved(start, 0, 0, at(0, 2)).ropes[0]?.hooks).toEqual([]);
    const above = moved(start, 0, 0, at(1, 0));
    expect(above.above[0][1]).toBe(true);
    expect(crossings(...(tauten(above) as [Point[], Point[]]))).toHaveLength(1);
  });

  it("put down on a line, lies on the side its rope comes from", () => {
    // A runs down under B; its lower end laid on B's line comes back over it.
    const start = board(
      4,
      [{ ends: [at(1, 0), at(1, 2)], hooks: [] }, across],
      [[1, 0]],
    );
    expect(legs(moved(start, 0, 1, at(2, 1)), 0)).toEqual([[1, 1]]);
  });

  it("carried exactly over a peg, crosses nothing there", () => {
    // B's peg at (1,1) is on A's path from (0,0) to (2,2), its rope on the
    // side A's comes from; under B, A would be hooked were it crossed.
    const start = board(
      4,
      [
        { ends: [at(0, 0), at(1, 3)], hooks: [] },
        { ends: [at(1, 1), at(0, 2)], hooks: [] },
      ],
      [[1, 0]],
    );
    expect(crossings(...(tauten(start) as [Point[], Point[]]))).toHaveLength(1);
    expect(moved(start, 0, 0, at(2, 2)).ropes[0]?.hooks).toEqual([]);
  });

  it("unhooks from one rope alone on the owner's board", () => {
    // The third rope's end from (2,2) to (4,4), straight over the fourth's
    // peg at (3,3): once off the sixth rope and the fourth together.
    const n = [
      [12, 5, hook(0, 5, 1)],
      [2, 29, hook(1, 4, 1)],
      [31, 14, hook(2, 3, 1), hook(3, 5, 1)],
      [32, 21, hook(2, 2, 0)],
      [0, 27, hook(1, 1, 0)],
      [10, 25, hook(0, 0, 1), hook(3, 2, 1)],
    ] as [number, number, ...Hook[]][];
    const start = board(
      6,
      n.map(([p, q, ...hooks]) => ({ ends: [p, q], hooks })),
    );
    expect(legs(moved(start, 2, 1, 28), 2)).toEqual([[3, 1]]);
  });
});
