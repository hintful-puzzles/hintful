/** A pair's contacts drawn as a twist: how many times the ropes cross in it,
 * which lies over at each crossing, and the room a coil needs. */

import { describe, expect, it } from "vitest";
import type { Point } from "../contract/types.ts";
import { randomNew, randomUpto } from "../random/index.ts";
import type { Hook, HookedBoard } from "./hooked-ropes.ts";
import { crossings, laidEnd, MOST_TURNS, moveEnd, tauten } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import { socketGrid } from "./hooked-ropes-layers.ts";
import { endMoves } from "./hooked-ropes-search.ts";
import {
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
  it("draws a coil with its neighbors a coil's length off at its length", () => {
    const [t] = twistsOf(COILED, tauten(COILED));
    expect(t.contacts).toBe(2);
    expect(t.half).toBeGreaterThanOrEqual(t.reach);
  });

  it("draws a coil whose end is a hole from it, where it has no room", () => {
    const cramped = pair(
      [at(1, 1), at(0, 0)],
      [hook(0, 1, 0), hook(1, 1, 1)],
      [at(0, 1), at(2, 1)],
      [hook(1, 0, 1), hook(0, 0, 0)],
    );
    // Not refused: drawn shorter, or round a peg where that has room.
    const [t] = twistsOf(cramped, tauten(cramped));
    expect(t.contacts).toBe(2);
    expect(
      t.half < t.reach ||
        Math.hypot(t.center.x - t.point.x, t.center.y - t.point.y) > 0,
    ).toBe(true);
  });

  it("draws a twist with no room shorter, a hook or a coil", () => {
    // A deal seldom holds one, since a twist is drawn where it has room; play
    // past it comes to them.
    const squeezed = [0, 0];
    played("squeezed", { w: 4, h: 4, ropes: 3 }, 12, (board) => {
      for (const t of twistsOf(board, tauten(board)))
        if (t.half < t.reach) squeezed[t.contacts > 1 ? 1 : 0]++;
    });
    expect(squeezed[0]).toBeGreaterThan(0);
    expect(squeezed[1]).toBeGreaterThan(0);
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

  it("is drawn round the peg's far side, crossing nothing, where it runs through it", () => {
    // The top row's rope runs through the peg in hole (1, 0), whose rope
    // leaves it downward: the shapes take the peg's end a hair back along its
    // rope, so the two do not cross, and the strand passes above the peg.
    const board = pair([at(0, 0), at(3, 0)], [], [at(1, 0), at(1, 3)], []);
    const [s, t] = drawn(board);
    const shapes = tauten(board);
    expect(crossings(shapes[0] as Point[], shapes[1] as Point[])).toEqual([]);
    expect(reachTo(board.sockets[at(1, 0)], s)).toBeGreaterThan(CLEAR);
    expect(timesCrossed(s, t)).toBe(0);
    expect(ropeOverPeg(board, shapes)).toBe(false);
    const peg = board.sockets[at(1, 0)];
    // Where the strand passes the peg's column: above it, clear of its rim.
    const over = s.flatMap((p, i) => {
      const q = s[i + 1];
      if (q === undefined || (p.x - peg.x) * (q.x - peg.x) > 0 || p.x === q.x)
        return [];
      return [p.y + ((peg.x - p.x) / (q.x - p.x)) * (q.y - p.y)];
    });
    expect(over.length).toBeGreaterThan(0);
    expect(peg.y - Math.max(...over)).toBeGreaterThan(PEG_RADIUS);
  });

  it("bends past a peg on its line, never wrapping half round it", () => {
    // The fourth hint reading's C4, its last ropes: the sixth rope straight
    // from (2, 2) to (5, 2) through the pegs in (3, 2) and (4, 2), whose ropes
    // leave down and up. Round each at its rim, the rope wound an S that read
    // as caught on both.
    const board: HookedBoard = {
      sockets: socketGrid(6, 36),
      ropes: [
        null,
        { ends: [27, 11], hooks: [] },
        { ends: [16, 0], hooks: [] },
        { ends: [26, 15], hooks: [] },
        { ends: [35, 19], hooks: [] },
        { ends: [14, 17], hooks: [] },
      ],
      above: [
        [false, true, true, true, true, false],
        [false, false, true, false, false, true],
        [false, false, false, false, false, false],
        [false, true, true, false, false, false],
        [false, true, true, true, false, false],
        [true, false, true, true, true, false],
      ],
    };
    const s = twistedStrands(board, tauten(board))[5]?.at;
    if (s === undefined) throw new Error("the sixth rope off");
    let turned = 0;
    for (let i = 1; i + 1 < s.length; i++) {
      const [u, v] = [
        { x: s[i].x - s[i - 1].x, y: s[i].y - s[i - 1].y },
        { x: s[i + 1].x - s[i].x, y: s[i + 1].y - s[i].y },
      ];
      turned += Math.abs(Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y));
    }
    // Wrapped half round each, it turned through two full turns.
    expect(turned).toBeLessThan(2 * Math.PI);
    for (const q of [board.sockets[15], board.sockets[16]])
      expect(reachTo(q, s)).toBeGreaterThan(CLEAR);
  });

  it("crosses a peg's rope clear of its rim, leaving a twist beside the peg", () => {
    // The fourth hint reading's C3 after its third step: the second rope
    // leaves its twist with the fifth just below the fourth rope's peg in
    // (2, 2), and goes round it on the side the fourth leaves by, over it.
    // Too near for the wide arc to start on its line, it went round at the
    // rim, hiding where the fourth rope starts.
    const h = (id: number, rope: number, overLeg: 0 | 1) => hook(id, rope, overLeg);
    const board: HookedBoard = {
      sockets: socketGrid(5, 30),
      ropes: [
        { ends: [19, 25], hooks: [] },
        { ends: [0, 8], hooks: [h(0, 4, 0)] },
        null,
        { ends: [24, 12], hooks: [] },
        { ends: [23, 16], hooks: [h(0, 1, 0)] },
      ],
      above: [
        [false, true, false, false, true],
        [false, false, false, true, true],
        [true, true, false, true, true],
        [true, false, false, false, false],
        [false, false, false, true, false],
      ],
    };
    const strands = twistedStrands(board, tauten(board));
    const [s, t] = [strands[1]?.at, strands[3]?.at];
    if (s === undefined || t === undefined) throw new Error("a rope off");
    const peg = board.sockets[12];
    const meets = s.flatMap((p, i) => {
      const q = s[i + 1];
      if (q === undefined) return [];
      const [a, b] = [t[0], t[t.length - 1]];
      const d = (b.x - a.x) * (q.y - p.y) - (b.y - a.y) * (q.x - p.x);
      if (Math.abs(d) < 1e-12) return [];
      const f = ((b.x - a.x) * (a.y - p.y) - (b.y - a.y) * (a.x - p.x)) / d;
      const g = ((q.x - p.x) * (a.y - p.y) - (q.y - p.y) * (a.x - p.x)) / d;
      return f >= 0 && f < 1 && g >= 0 && g <= 1
        ? [{ x: p.x + f * (q.x - p.x), y: p.y + f * (q.y - p.y) }]
        : [];
    });
    expect(meets).toHaveLength(1);
    expect(Math.hypot(meets[0].x - peg.x, meets[0].y - peg.y)).toBeGreaterThan(
      PEG_RADIUS + 0.2,
    );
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
    // length clears no peg along any leg: drawn at half of it, which a single
    // hook may be, it clears them, where it sat on the peg.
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

  it("never draws a hook so short that its crossings run together", () => {
    // At a third of its length a hook's crossings came a tenth of a hole
    // apart, closer than the strands swing, and read as a lump.
    let twists = 0;
    played("lump", { w: 6, h: 6, ropes: 6 }, 6, (board) => {
      for (const t of twistsOf(board, tauten(board))) {
        twists++;
        expect((2 * t.half) / t.crossings).toBeGreaterThan(0.149);
      }
    });
    expect(twists).toBeGreaterThan(100);
  });

  it("draws no twist that folds a rope back over it, where another place has room", () => {
    // The fourth hint reading's C4 at its start: the sixth rope hooked on the
    // fifth at its own peg in (5, 2), the fifth running straight down through
    // it. Drawn down the fifth rope's leg, over the hole in (5, 3), the sixth
    // came to the twist's far end and ran back up past it to its peg.
    const h = (id: number, rope: number, overLeg: 0 | 1) => hook(id, rope, overLeg);
    const board: HookedBoard = {
      sockets: socketGrid(6, 36),
      ropes: [
        { ends: [6, 32], hooks: [h(0, 5, 0)] },
        { ends: [27, 11], hooks: [] },
        { ends: [16, 0], hooks: [] },
        { ends: [26, 3], hooks: [h(1, 5, 1)] },
        { ends: [35, 5], hooks: [h(2, 5, 1)] },
        { ends: [14, 17], hooks: [h(0, 0, 0), h(1, 3, 1), h(2, 4, 1)] },
      ],
      above: [
        [false, false, true, true, true, true],
        [true, false, true, true, false, true],
        [false, false, false, false, false, false],
        [false, false, true, false, true, true],
        [false, true, true, false, false, true],
        [false, false, true, false, false, false],
      ],
    };
    const t = twistsOf(board, tauten(board)).find((u) => u.ropes.join() === "4,5");
    if (t === undefined) throw new Error("no hook of the fifth and sixth ropes");
    expect(t.clear).toBe(true);
    for (const [s, pts] of t.strands.entries()) {
      const axis = {
        x: pts[pts.length - 1].x - pts[0].x,
        y: pts[pts.length - 1].y - pts[0].y,
      };
      const [before, after] = t.legs[s];
      const into = { x: pts[0].x - before.at.x, y: pts[0].y - before.at.y };
      const out = {
        x: after.at.x - pts[pts.length - 1].x,
        y: after.at.y - pts[pts.length - 1].y,
      };
      for (const v of [into, out]) {
        const n = Math.hypot(v.x, v.y) * Math.hypot(axis.x, axis.y);
        if (n > 0) expect((v.x * axis.x + v.y * axis.y) / n).toBeGreaterThan(-0.5);
      }
    }
    // Clear of the hole below the peg.
    expect(Math.hypot(t.center.x - 5, t.center.y - 3)).toBeGreaterThan(0.4);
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
