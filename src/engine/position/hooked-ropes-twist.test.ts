/** A pair's contacts drawn as a twist: how many times the ropes cross in it,
 * which lies over at each crossing, and the room a coil needs. */

import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import type { Hook, HookedBoard } from "./hooked-ropes.ts";
import { moveEnd, tauten } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { endMoves } from "./hooked-ropes-search.ts";
import {
  allRoomy,
  mostCrossingsAtOneSpot,
  PEG_RADIUS,
  ropeOverPeg,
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

  it("crosses a coil of two twice a turn and once more, over and under in turn", () => {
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
    // A deal seldom holds one, since a twist is drawn where it has room; play
    // past it comes to them.
    let squeezed = 0;
    played("squeezed", { w: 4, h: 4, ropes: 3 }, 12, (board) => {
      for (const t of twistsOf(board, tauten(board)))
        if (t.half < t.reach) {
          expect(t.contacts).toBe(1);
          squeezed++;
        }
    });
    expect(squeezed).toBeGreaterThan(0);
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
    let board = hookedStart({ ...size, moves: 16, line: [3, 6], budget: 500 }, rng);
    for (let k = 0; k < steps; k++) {
      each(board);
      const moves = endMoves(board);
      const after = moveEnd(board, moves[randomUpto(rng, moves.length)]);
      if (typeof after !== "string") board = after;
    }
  }
}

/** How far `p` comes to the polyline `line`. */
function reachTo(p: Point, line: readonly Point[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2),
    );
    best = Math.min(
      best,
      Math.hypot(a.x + t * (b.x - a.x) - p.x, a.y + t * (b.y - a.y) - p.y),
    );
  }
  return best;
}

/** How many times polylines `s` and `t` cross. */
function timesCrossed(s: readonly Point[], t: readonly Point[]): number {
  const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;
  const sub = (p: Point, q: Point) => ({ x: p.x - q.x, y: p.y - q.y });
  let n = 0;
  for (let i = 0; i + 1 < s.length; i++)
    for (let j = 0; j + 1 < t.length; j++) {
      const d = cross(sub(s[i + 1], s[i]), sub(t[j + 1], t[j]));
      if (d === 0) continue;
      const u = cross(sub(t[j], s[i]), sub(t[j + 1], t[j])) / d;
      const v = cross(sub(t[j], s[i]), sub(s[i + 1], s[i])) / d;
      if (u >= 0 && u < 1 && v >= 0 && v < 1) n++;
    }
  return n;
}

describe("a rope across another's peg", () => {
  /** Clear of a peg: past its edge by a rope's half width and a gap. */
  const CLEAR = PEG_RADIUS + 0.09;
  /** The first rope's strand and the second's, drawn. */
  const drawn = (board: HookedBoard) => {
    const [s, t] = twistedStrands(board, tauten(board));
    if (s === null || t === null) throw new Error("a rope off");
    return [s.at, t.at] as const;
  };

  it("is drawn round the peg, crossing its rope, where it runs through it", () => {
    // The top row's rope runs through the peg in hole (1, 0), whose rope
    // leaves it downward: the shapes count the two as crossing there.
    const board = pair([at(0, 0), at(3, 0)], [], [at(1, 0), at(1, 3)], []);
    const [s, t] = drawn(board);
    expect(reachTo(board.sockets[at(1, 0)], s)).toBeGreaterThan(CLEAR);
    expect(timesCrossed(s, t)).toBe(1);
    expect(ropeOverPeg(board, tauten(board))).toBe(false);
    // Far enough out that the peg's rope shows between its peg and the
    // crossing, past both ropes' half widths: at the peg's rim, the rope on
    // top hid where the other starts.
    const peg = board.sockets[at(1, 0)];
    // The peg's rope runs straight down from it: where the strand meets that.
    const below = s.flatMap((p, i) => {
      const q = s[i + 1];
      if (q === undefined || (p.x - peg.x) * (q.x - peg.x) > 0 || p.x === q.x)
        return [];
      return [p.y + ((peg.x - p.x) / (q.x - p.x)) * (q.y - p.y)];
    });
    expect(below.length).toBeGreaterThan(0);
    expect(Math.min(...below) - peg.y).toBeGreaterThan(PEG_RADIUS + 0.2);
  });

  it("is drawn round the peg on the side it passes, crossing nothing new", () => {
    // From (0, 0) to (3, 2) the rope passes 0.28 above the peg in (1, 1),
    // over its edge, whose rope runs down away from it.
    const board = pair([at(0, 0), at(3, 2)], [], [at(1, 1), at(1, 3)], []);
    const [s, t] = drawn(board);
    expect(reachTo(board.sockets[at(1, 1)], s)).toBeGreaterThan(CLEAR);
    expect(timesCrossed(s, t)).toBe(0);
  });
});

describe("where a twist is drawn", () => {
  it("keeps a twist that has room clear of every peg, not only its own pair's", () => {
    let clear = 0;
    let moved = 0;
    played("clear", { w: 5, h: 6, ropes: 5 }, 6, (board) => {
      const pegs = board.ropes
        .flatMap((r) => r?.ends ?? [])
        .map((s) => board.sockets[s]);
      for (const t of twistsOf(board, tauten(board))) {
        if (!t.clear) continue;
        clear++;
        if (t.center.x !== t.point.x || t.center.y !== t.point.y) moved++;
        for (const q of pegs)
          for (const strand of t.strands)
            expect(reachTo(q, strand)).toBeGreaterThan(PEG_RADIUS);
      }
    });
    expect(clear).toBeGreaterThan(0);
    expect(moved).toBeGreaterThan(0);
  });

  it("draws a hook on its pair's peg shorter where that clears the pegs", () => {
    // A hook made round a rope right at its peg, where a twist of the hook's
    // length clears no peg along any leg: drawn at a half or a third of it,
    // which a single hook may be, it clears them, where it sat on the peg.
    let onPeg = 0;
    let shorter = 0;
    played("on a peg", { w: 4, h: 6, ropes: 4 }, 8, (board) => {
      for (const t of twistsOf(board, tauten(board))) {
        const pegs = t.ropes.flatMap((r) => board.ropes[r]?.ends ?? []);
        const on = pegs.some((s) => {
          const q = board.sockets[s];
          return Math.hypot(q.x - t.point.x, q.y - t.point.y) < 1e-3;
        });
        if (!on || t.contacts > 1) continue;
        onPeg++;
        if (t.clear && t.half <= t.reach / 2 + 1e-9) shorter++;
      }
    });
    expect(onPeg).toBeGreaterThan(0);
    expect(shorter).toBeGreaterThan(0);
  });

  it("draws a twist hemmed in along its legs round the peg, on its rope's side", () => {
    // Contacts pulled to a peg, where no place along any leg clears it: the
    // twist is drawn on a ring round the peg, and round its own rope's peg
    // only on the side that rope leaves by.
    let rounded = 0;
    played("round a peg", { w: 4, h: 6, ropes: 4 }, 8, (board) => {
      for (const t of twistsOf(board, tauten(board))) {
        const off = { x: t.center.x - t.point.x, y: t.center.y - t.point.y };
        const alongLeg = t.legs.flat().some(({ at: q }) => {
          const leg = { x: q.x - t.point.x, y: q.y - t.point.y };
          const n = Math.hypot(leg.x, leg.y) * Math.hypot(off.x, off.y);
          return n > 0 && Math.abs(leg.x * off.y - leg.y * off.x) / n < 1e-6;
        });
        if (!t.clear || Math.hypot(off.x, off.y) < 1e-9 || alongLeg) continue;
        rounded++;
        for (const [l0, l1] of t.legs)
          for (const [s, o] of [
            [l0, l1],
            [l1, l0],
          ])
            if (s.socket && Math.hypot(s.at.x - t.point.x, s.at.y - t.point.y) < 0.4) {
              const leaves = { x: o.at.x - s.at.x, y: o.at.y - s.at.y };
              const side = { x: t.center.x - s.at.x, y: t.center.y - s.at.y };
              expect(leaves.x * side.x + leaves.y * side.y).toBeGreaterThan(0);
            }
      }
    });
    expect(rounded).toBeGreaterThan(0);
  });

  it("never draws a hook behind its rope's own peg, where the rope would run on", () => {
    // The third hint reading's B3 after its first move: the third rope hooked
    // on the second at the second's peg in hole 17, (2, 3), from which the
    // second rope leaves upward, and the first rope crosses it there.
    const h = (id: number, rope: number, overLeg: 0 | 1) => hook(id, rope, overLeg);
    const board: HookedBoard = {
      sockets: socketGrid(5, 30),
      ropes: [
        { ends: [1, 23], hooks: [h(0, 2, 1)] },
        { ends: [17, 2], hooks: [h(1, 2, 0), h(2, 3, 1), h(3, 3, 0)] },
        { ends: [28, 27], hooks: [h(0, 0, 1), h(1, 1, 1)] },
        { ends: [4, 7], hooks: [h(3, 1, 0), h(2, 1, 1)] },
        { ends: [9, 16], hooks: [] },
      ],
      above: [
        [false, true, true, true, false],
        [false, false, false, false, false],
        [false, true, false, true, true],
        [false, true, false, false, false],
        [true, true, false, true, false],
      ],
    };
    const t = twistsOf(board, tauten(board)).find((u) => u.ropes.join() === "1,2");
    if (t === undefined) throw new Error("no hook of the second and third ropes");
    expect(Math.hypot(t.point.x - 2, t.point.y - 3)).toBeLessThan(1e-3);
    // Down is behind the peg: drawn there, the rope ran on below it.
    expect(t.center.y).toBeLessThan(3 + 1e-3);
  });
});
