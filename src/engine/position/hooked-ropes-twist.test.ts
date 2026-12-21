/** A pair's contacts drawn as a twist: how many times the ropes cross in it,
 * which lies over at each crossing, and which boards are plain to read. */

import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../random/index.ts";
import type { Hook, HookedBoard } from "./hooked-ropes.ts";
import { laidEnd, MOST_TURNS, moveEnd, tauten } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { endMoves } from "./hooked-ropes-search.ts";
import { crowded, type Twist, twistedStrands, twistsOf } from "./hooked-ropes-twist.ts";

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

  it("crosses a coil of two twice a turn, over and under in turn", () => {
    // Its legs leave on the sides that make the crossings odd.
    const [t] = twistsOf(COILED, tauten(COILED));
    expect(t.contacts).toBe(2);
    expect(t.crossings).toBe(5);
    expect(overs(t)).toEqual([true, false, true, false, true]);
  });

  it("crosses once more where the ropes leave on the sides they came in by", () => {
    const [t] = twistsOf(CROSSED, tauten(CROSSED));
    expect(t.crossings).toBe(3);
    expect(overs(t)).toEqual([true, false, true]);
  });

  it("gives every count of turns its own count of crossings", () => {
    // Twice a turn, and once more where the legs make it odd: a coil of k
    // turns crosses 2k or 2k + 1 times, never as one of k - 1 or k + 1 does.
    const seen = new Map<number, Set<number>>();
    played("counts", { w: 5, h: 6, ropes: 5 }, 6, (board) => {
      for (const t of twistsOf(board, tauten(board))) {
        expect(t.crossings - 2 * t.contacts).toBeGreaterThanOrEqual(0);
        expect(t.crossings - 2 * t.contacts).toBeLessThanOrEqual(1);
        const of = seen.get(t.crossings) ?? new Set();
        seen.set(t.crossings, of.add(t.contacts));
      }
    });
    for (const turns of seen.values()) expect(turns.size).toBe(1);
    expect(seen.size).toBeGreaterThan(3);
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
  });
});

describe("where a twist is drawn", () => {
  it("is drawn on the point its contacts lie at, tighter where it has less room", () => {
    const lengths: number[] = [];
    played("drawn", { w: 5, h: 6, ropes: 5 }, 6, (board) => {
      const shapes = tauten(board);
      for (const { ropes, from, point, stretch, crossings: n } of twistsOf(
        board,
        shapes,
      )) {
        expect(shapes[ropes[0]]?.[from[0] + 1]).toEqual(point);
        const [p, q] = stretch;
        expect((p.x + q.x) / 2).toBeCloseTo(point.x, 9);
        expect((p.y + q.y) / 2).toBeCloseTo(point.y, 9);
        lengths.push(Math.hypot(q.x - p.x, q.y - p.y) / n);
      }
    });
    expect(lengths.length).toBeGreaterThan(300);
    expect(Math.min(...lengths)).toBeCloseTo(0.2, 9);
    expect(Math.max(...lengths)).toBeCloseTo(0.36, 9);
  });

  it("draws its two ropes crossing as many times as it says", () => {
    let seen = 0;
    played("crossing", { w: 5, h: 6, ropes: 5 }, 4, (board) => {
      const shapes = tauten(board);
      for (const t of twistsOf(board, shapes)) {
        if (!t.open) continue;
        const [s, u] = t.strands.map((pts) => pts.filter((_, i) => i % 2 === 0));
        // Between crossings the two swing to opposite sides, so each crossing
        // is one point both pass, and they meet at no other.
        const shared = t.strands[0].filter((p) =>
          t.strands[1].some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-9),
        );
        expect(shared).toHaveLength(t.crossings);
        expect(s).toHaveLength(u.length);
        seen++;
      }
    });
    expect(seen).toBeGreaterThan(50);
  });

  it("draws a rope through another's peg straight on", () => {
    const board = pair([at(0, 0), at(3, 0)], [], [at(1, 0), at(1, 3)], []);
    const [s] = twistedStrands(board, tauten(board));
    expect(s?.at).toEqual([board.sockets[at(0, 0)], board.sockets[at(3, 0)]]);
  });
});

describe("a board plain to read", () => {
  const why = (board: HookedBoard) => crowded(board, tauten(board));

  it("is one of ropes each clear of the others' pegs", () => {
    expect(why(pair([at(0, 0), at(3, 0)], [], [at(1, 1), at(1, 3)], []))).toBeNull();
  });

  it("is not one with a rope over a peg", () => {
    expect(why(pair([at(0, 0), at(3, 0)], [], [at(1, 0), at(1, 3)], []))).toBe(
      "a rope over a peg",
    );
  });

  it("is not one with a twist its ropes cross straight through", () => {
    expect(why(CROSSED)).toBe("a twist its ropes do not run straight into");
  });

  it("is not one with a twist at a peg", () => {
    // Two V's whose four pegs' middle is (1, 1), where a third rope starts.
    const base = pair(
      [at(0, 0), at(2, 0)],
      [hook(0, 1, 0)],
      [at(0, 2), at(2, 2)],
      [hook(0, 0, 1)],
    );
    expect(why(base)).toBeNull();
    const row = [false, false, false];
    const third = (p: number, q: number): HookedBoard => ({
      ...base,
      ropes: [...base.ropes, { ends: [p, q], hooks: [] }],
      above: [row, row, row],
    });
    expect(why(third(at(1, 1), at(1, 3)))).toBe("a twist at a peg");
    expect(why(third(at(1, 0), at(1, 3)))).toBe("a rope through a twist");
  });
});

describe("turns", () => {
  it("refuses a move only where it winds a pair a third time", () => {
    let wound = 0;
    played("wound", { w: 5, h: 5, ropes: 4 }, 8, (board) => {
      for (const move of endMoves(board)) {
        const laid = laidEnd(board, move);
        if (typeof laid === "string") continue;
        const most = Math.max(
          0,
          ...laid.ropes.map((r) => {
            const turns = new Map<number, number>();
            for (const h of r?.hooks ?? [])
              turns.set(h.rope, (turns.get(h.rope) ?? 0) + 1);
            return Math.max(0, ...turns.values());
          }),
        );
        const after = moveEnd(board, move);
        expect(after === "wound").toBe(most > MOST_TURNS);
        if (after === "wound") wound++;
      }
    });
    expect(wound).toBeGreaterThan(0);
  });
});

/** Each board of 20 deals of `size`, each played on `steps` random moves. */
function played(
  name: string,
  size: { w: number; h: number; ropes: number },
  steps: number,
  each: (board: HookedBoard) => void,
): void {
  for (let seed = 0; seed < 20; seed++) {
    const rng = randomNew(`${name} ${seed}`);
    let board = hookedStart({ ...size, moves: 40, line: [3, 6], budget: 500 }, rng);
    for (let k = 0; k < steps; k++) {
      each(board);
      const moves = endMoves(board);
      const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
      if (typeof after !== "string") board = after;
    }
  }
}
