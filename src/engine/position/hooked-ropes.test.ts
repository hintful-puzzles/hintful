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

/** The pull on each point where contacts lie: the sum of the unit vectors
 * from it along every segment that leaves it, which is zero where the ropes
 * through it are at their shortest, unless it lies on a socket. Contacts
 * drawn together, as a coil's or a rope's round two, are one point. */
function pulls(b: HookedBoard, shapes: ReturnType<typeof tauten>): Point[] {
  const points: { at: Point; pull: Point }[] = [];
  const near = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-4;
  b.ropes.forEach((rope, r) => {
    const line = shapes[r] ?? [];
    rope?.hooks.forEach((_, i) => {
      const c = line[i + 1];
      const point = points.find((p) => near(p.at, c)) ?? {
        at: c,
        pull: { x: 0, y: 0 },
      };
      if (!points.includes(point)) points.push(point);
      for (const q of [line[i], line[i + 2]]) {
        if (near(q, c)) continue;
        const d = Math.hypot(q.x - c.x, q.y - c.y);
        point.pull.x += (q.x - c.x) / d;
        point.pull.y += (q.y - c.y) / d;
      }
    });
  });
  return points.map((p) => p.pull);
}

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

  it("winding A round B again is refused where the coil has no room", () => {
    const hooked = moved(start, 0, 1, at(0, 0));
    // A's first end round B once more: next to B, the coil's crossings
    // reach B's peg; a hole further, they fit.
    expect(moveEnd(hooked, { rope: 0, end: 0, to: at(1, 1) })).toBe("cramped");
    expect(moved(hooked, 0, 0, at(0, 2)).ropes[0]?.hooks).toHaveLength(2);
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

  it("places each contact where the ropes through it are shortest", () => {
    const shapes = tauten(both);
    const balance = pulls(both, shapes);
    expect(balance).toHaveLength(1);
    for (const pull of balance) expect(Math.hypot(pull.x, pull.y)).toBeLessThan(1e-3);
    // A's loop draws C up to B: the three meet at one point, between B's
    // line and A's sockets, as a rope round two others pulls them together.
    const [a, b, c] = shapes.map((l) => l?.[1]);
    expect(a?.y).toBeLessThan(1);
    expect(b).toEqual(a);
    expect(
      Math.hypot((c?.x ?? 0) - (a?.x ?? 0), (c?.y ?? 0) - (a?.y ?? 0)),
    ).toBeLessThan(1e-4);
  });

  it("laying A's end back across the pair it holds frees it from both", () => {
    // C now runs up to B, so the end laid back to (3,2) crosses both.
    const back = moved(both, 0, 1, at(3, 2));
    expect(back.ropes.map((r) => r?.hooks)).toEqual([[], [], []]);
    expect(back.above[1][0] && back.above[2][0]).toBe(true);
    expect(left(drain(back))).toEqual([]);
  });
});

describe("a crossing a move brings about", () => {
  const at = (x: number, y: number) => x + y * 6;

  it("lies under a rope that swept over its socket", () => {
    // A (0) hangs from (2,0) and (3,0), hooked on B (1), which it pulls up
    // clear of D (2), standing from (2,1) to (2,3) over B. A's over-leg laid
    // back to (3,4) lets B go: B springs straight along y = 2, across D's
    // socket at (2,1)'s side, and lies over D.
    const start = board(
      6,
      [
        { ends: [at(2, 0), at(3, 0)], hooks: [hook(0, 1, 1)] },
        { ends: [at(0, 2), at(4, 2)], hooks: [hook(0, 0, 0)] },
        { ends: [at(2, 1), at(2, 3)], hooks: [] },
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
    // D (2) along y = 4, which lies over B. A's end laid at (3,5) hooks B
    // and pulls its bend down across D, over it.
    const start = board(
      6,
      [
        { ends: [at(2, 5), at(2, 1)], hooks: [] },
        { ends: [at(0, 2), at(5, 2)], hooks: [] },
        { ends: [at(1, 4), at(4, 4)], hooks: [] },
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

  it("puts a hook's contact where the four legs are shortest in all", () => {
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

  it("pulls a hook onto a socket when the shortest shape lies there", () => {
    // B's first end (1,1) lies on the straight way from A's end to A's
    // other: A's V closes onto it.
    const b = board(4, [
      { ends: [at(1, 0), at(1, 2)], hooks: [hook(0, 1, 0)] },
      { ends: [at(1, 1), at(3, 1)], hooks: [hook(0, 0, 1)] },
    ]);
    // A contact on a socket is reached slowest: within a thousandth of the
    // grid's spacing.
    const [a] = tauten(b);
    expect(a?.[1].x).toBeCloseTo(1, 2);
    expect(a?.[1].y).toBeCloseTo(1, 2);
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
