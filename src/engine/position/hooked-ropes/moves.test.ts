/** The rope model: what a carried end lays, what pulling straight lets go and
 * what it may not, and which ropes are free. */

import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../../random/index.ts";
import { endColors } from "../../testing/rope-coloring.ts";
import { anyTangle, randomlyMoved, ropeBoard } from "../../testing/ropes.ts";
import { freeRopes, type HookedBoard, timesCrossed } from "./board.ts";
import { endMoves, laidEnd, moveEnd, takenOut, tightened } from "./moves.ts";
import { hookedOn } from "./pull.ts";
import { crampedSpots } from "./readable.ts";

const at = (x: number, y: number) => x + y * 4;

const moved = (b: HookedBoard, rope: number, end: 0 | 1, to: number): HookedBoard => {
  const after = moveEnd(b, { rope, end, to });
  if (typeof after === "string") throw new Error(`refused: ${after}`);
  return after;
};

/** Which ropes each is hooked on. */
const hooks = (b: HookedBoard) => hookedOn(b).map((s) => [...s].sort());

/** A straight rope from (1,0) to (1,2) under one across from (0,1) to (3,1). */
const UNDER = ropeBoard(
  4,
  4,
  [
    [at(1, 0), at(1, 2)],
    [at(0, 1), at(3, 1)],
  ],
  "0",
);

describe("a carried end", () => {
  it("laid back over a rope its own lies under hooks the two", () => {
    const after = moved(UNDER, 0, 1, at(2, 0));
    expect(hooks(after)).toEqual([[1], [0]]);
    expect(timesCrossed(after, 0, 1)).toBe(2);
    expect(freeRopes(after)).toEqual([]);
  });

  it("carried back undoes the hook", () => {
    const after = moved(moved(UNDER, 0, 1, at(2, 0)), 0, 1, at(1, 2));
    expect(hooks(after)).toEqual([[], []]);
    expect(timesCrossed(after, 0, 1)).toBe(1);
    expect(freeRopes(after)).toEqual([1]);
  });

  it("laid back over a rope its own lies over slides off it", () => {
    const over = ropeBoard(
      4,
      4,
      [
        [at(1, 0), at(1, 2)],
        [at(0, 1), at(3, 1)],
      ],
      "1",
    );
    const after = moved(over, 0, 1, at(2, 0));
    expect(after.crossings).toEqual([]);
    expect(freeRopes(after)).toEqual([0, 1]);
  });

  it("winds a hook on, where its side of it lies under", () => {
    const hooked = moved(UNDER, 0, 1, at(2, 0));
    const wound = moved(hooked, 0, 0, at(2, 3));
    expect(timesCrossed(wound, 0, 1)).toBe(3);
    expect(hooks(wound)).toEqual([[1], [0]]);
  });

  it("is refused a socket that holds an end, and a rope that is off", () => {
    expect(moveEnd(UNDER, { rope: 0, end: 1, to: at(3, 1) })).toBe("occupied");
    const [first, second] = [takenOut(UNDER, 1), { rope: 1, end: 0, to: 0 } as const];
    expect(moveEnd(first, second)).toBe("off");
  });
});

describe("a rope pulled from under another", () => {
  // The second rope runs from (1,1) to (3,1), over the first, which runs down
  // from (2,0) to (2,2).
  const start = ropeBoard(
    4,
    4,
    [
      [at(2, 0), at(2, 2)],
      [at(1, 1), at(3, 1)],
    ],
    "0",
  );

  it("past its peg stays caught round the peg", () => {
    // Its two ends carried to the left, a hole past the second's peg: straight,
    // the first would cross nothing, and it cannot get there from under it.
    const after = moved(moved(start, 0, 0, at(0, 0)), 0, 1, at(0, 2));
    expect(after.ropes[0]?.bends).toHaveLength(1);
    expect(after.ropes[0]?.bends[0].x).toBeGreaterThan(1);
    expect(hooks(after)).toEqual([[1], [0]]);
    expect(freeRopes(after)).toEqual([1]);
  });

  it("is let go when the rope over it is taken out", () => {
    const caught = moved(moved(start, 0, 0, at(0, 0)), 0, 1, at(0, 2));
    const after = takenOut(caught, 1);
    expect(after.ropes[0]?.bends).toEqual([]);
    expect(freeRopes(after)).toEqual([0]);
  });

  it("slides off its end where it lies over instead", () => {
    const over = ropeBoard(
      4,
      4,
      [
        [at(2, 0), at(2, 2)],
        [at(1, 1), at(3, 1)],
      ],
      "1",
    );
    const after = moved(moved(over, 0, 0, at(0, 0)), 0, 1, at(0, 2));
    expect(after.ropes[0]?.bends).toEqual([]);
    expect(after.crossings).toEqual([]);
  });
});

describe("the owner's board", () => {
  it("does not let teal go when its end is carried straight down", () => {
    // Teal (0) from (1,5) to (2,2), under olive (1), which runs from (4,1) to
    // (1,4): its end carried from (2,2) to (2,4) came out from under it, and
    // "moving this node down would not physically untangle it".
    const board = ropeBoard(
      6,
      6,
      [
        [31, 14],
        [10, 25],
      ],
      "0",
    );
    const after = moved(board, 0, 1, 26);
    expect(hooks(after)).toEqual([[1], [0]]);
    expect(timesCrossed(after, 0, 1)).toBe(2);
  });
});

describe("a hook too tight to show", () => {
  /** What moves at random from boards a few moves from their deal come to. */
  const outcomes = () => {
    const rng = randomNew("cramped");
    const out: { before: HookedBoard; after: ReturnType<typeof moveEnd> }[] = [];
    for (let g = 0; g < 10; g++) {
      let before = anyTangle(4, 6, 4, rng);
      for (let k = 0; k < 40; k++) {
        const moves = endMoves(before);
        const after = moveEnd(before, moves[randomUpto(rng, moves.length)]);
        out.push({ before, after });
        if (typeof after !== "string" && k % 10 === 9) before = after;
      }
    }
    return out;
  };

  it("is refused, a rope over another and under it in one spot, and seldom", () => {
    // The owner's playtest: "this kind of situation should be rejected".
    const all = outcomes();
    for (const { before, after } of all)
      if (typeof after !== "string")
        expect(crampedSpots(after)).toBeLessThanOrEqual(crampedSpots(before));
    const refused = all.filter(({ after }) => after === "cramped").length;
    expect(refused).toBeGreaterThan(0);
    expect(refused).toBeLessThan(all.length / 8);
  });
});

describe("pulling ropes straight", () => {
  /** Boards played at random from ropes laid straight. */
  const played = (name: string, games: number, steps: number) =>
    Array.from({ length: games }, (_, g) => {
      const rng = randomNew(`${name} ${g}`);
      let board = ropeBoard(
        5,
        5,
        [
          [0, 24],
          [4, 20],
          [2, 22],
          [10, 14],
        ],
        "010110",
      );
      return Array.from({ length: steps }, () => {
        board = randomlyMoved(board, rng);
        return board;
      });
    }).flat();

  it("never takes one rope through another, or from under it past its peg", () => {
    // The colors its ends allow tell tangles apart and know nothing of how a
    // rope is pulled: the same before and after, though a move changes them.
    let [judged, changed] = [0, 0];
    for (const board of played("colors", 30, 12)) {
      const moves = endMoves(board);
      const move = moves[Math.floor(moves.length * ((judged * 0.618) % 1))];
      const laid = laidEnd(board, move);
      if (typeof laid === "string") continue;
      const tight = tightened(laid);
      expect(endColors(tight)).toBe(endColors(laid));
      // A move also spreads crossings piled up, as a real rope could.
      const played = moveEnd(board, move);
      if (typeof played !== "string") expect(endColors(played)).toBe(endColors(laid));
      if (endColors(tight) !== endColors(board)) changed++;
      judged++;
    }
    expect(judged).toBe(360);
    // Blind, it would see no move change a tangle.
    expect(changed).toBeGreaterThan(200);
  });

  it("leaves each rope bent only where something holds it", () => {
    const loose: number[] = [];
    let bent = 0;
    for (const board of played("bends", 20, 10)) {
      const on = hookedOn(board);
      const own = new Set(board.crossings.flatMap((c) => (c.a === c.b ? [c.a] : [])));
      const bends = board.ropes.flatMap((r, a) =>
        (r?.bends.length ?? 0) > 0 ? [a] : [],
      );
      bent += bends.length;
      loose.push(...bends.filter((a) => on[a].size === 0 && !own.has(a)));
    }
    expect(loose).toEqual([]);
    expect(bent).toBeGreaterThan(100);
  });

  it("keeps every bend on the board, apart from its rope's others", () => {
    for (const { ropes } of played("places", 20, 12))
      for (const r of ropes)
        r?.bends.forEach((p, i) => {
          expect(Math.min(p.x, p.y)).toBeGreaterThan(-0.5);
          expect(Math.max(p.x, p.y)).toBeLessThan(4.5);
          for (const q of r.bends.slice(i + 1))
            expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.01);
        });
  });
});
