import { describe, expect, it } from "vitest";
import { type Arrangement, arrangementLength, shuffleOf } from "./arrangement-line.ts";

/** A 3x3 board whose rows and columns slide round by one either way. */
const SLIDES = Array.from({ length: 12 }, (_, i) => {
  const [line, by, row] = [i % 3, i % 2 === 0 ? 1 : 2, i < 6];
  return shuffleOf(
    Array.from({ length: 9 }, (_, c) => {
      const [x, y] = [c % 3, Math.floor(c / 3)];
      if ((row ? y : x) !== line) return c;
      return row ? y * 3 + ((x + by) % 3) : ((y + by) % 3) * 3 + x;
    }),
  );
});

/** A 2x3 board with a hole, which changes places with the piece beside it. */
const SWAPS = [
  [0, 1],
  [1, 2],
  [3, 4],
  [4, 5],
  [0, 3],
  [1, 4],
  [2, 5],
].map(([a, b]) => ({ cells: [a, b], from: [b, a], spin: [0, 0] }));

/** Every board and its distance from `goal`, by plain breadth-first search. */
function distances(p: Pick<Arrangement, "goal" | "shuffles" | "hole">) {
  const far = new Map([[Array.from(p.goal).join(), 0]]);
  const queue = [Array.from(p.goal)];
  for (const on of queue)
    for (const { cells, from } of p.shuffles) {
      if (p.hole !== null && !cells.some((c) => on[c] === p.hole)) continue;
      const to = on.slice();
      cells.forEach((c, i) => {
        to[c] = on[from[i]];
      });
      if (far.has(to.join())) continue;
      far.set(to.join(), (far.get(on.join()) ?? 0) + 1);
      queue.push(to);
    }
  return { far, boards: queue };
}

const GAMES = [
  { name: "lines", goal: [1, 2, 3, 4, 5, 6, 7, 8, 9], shuffles: SLIDES, hole: null },
  { name: "alike", goal: [1, 1, 1, 2, 2, 2, 3, 3, 3], shuffles: SLIDES, hole: null },
  { name: "a hole", goal: [1, 2, 3, 4, 5, 0], shuffles: SWAPS, hole: 0 },
];

describe("an arrangement's line", () => {
  it.each(GAMES)("is as short as the shortest: $name", ({ goal, shuffles, hole }) => {
    const { far, boards } = distances({ goal, shuffles, hole });
    for (let i = 1; i <= 12; i++) {
      const start = boards[Math.floor(((boards.length - 1) * i) / 16)];
      const p = { start, goal, ways: 1, facing: goal.map(() => 0), shuffles, hole };
      expect(arrangementLength(p)).toBe(far.get(start.join()));
    }
  });

  it("is what a board of its size takes, where the beam finds none so short", () => {
    // Pieces no move brings home: each turns in place, and one is asked to be
    // elsewhere.
    const turn = { cells: [0], from: [0], spin: [1] };
    const p = {
      start: [2, 1, 3],
      goal: [1, 2, 3],
      ways: 4,
      facing: [0, 0, 0],
      shuffles: [turn, { ...turn, spin: [3] }],
      hole: null,
    };
    expect(arrangementLength(p)).toBeGreaterThan(5);
  });
});
