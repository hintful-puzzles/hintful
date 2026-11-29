/** The piece each slide is told by, where pieces may be alike. */

import { describe, expect, it } from "vitest";
import { followPlan, type LinePlan } from "./slide-follow.ts";

// A board of three by three, its rows numbered before its columns.
const row = (y: number, on: number): LinePlan => ({
  slide: y,
  cells: [3 * y, 3 * y + 1, 3 * y + 2],
  on,
});
const column = (x: number, on: number): LinePlan => ({
  slide: 3 + x,
  cells: [x, x + 3, x + 6],
  on,
});
const round = (a: number, b: number): number => (a === b ? 0 : 1);
const far = (a: number, b: number): number =>
  round(a % 3, b % 3) + round(Math.floor(a / 3), Math.floor(b / 3));

const follow = (plan: readonly LinePlan[], start: number[], goal = start) =>
  followPlan(plan, Int32Array.from(start), goal, far);

const alike = [1, 1, 1, 1, 1, 1, 1, 1, 1];

describe("the piece a slide is told by, where pieces may be alike", () => {
  it("goes where the whole plan leaves it, of two as near the first place", () => {
    expect(follow([row(0, 1)], alike)).toEqual([
      { moved: 2, lands: 0, ends: 0, continues: false, belongs: true },
    ]);
  });

  it("is followed while it gets nearer, and not once it is there", () => {
    // The second slide also takes a piece to 0, an earlier place than the 2
    // that the piece followed is on its way to.
    const plan = [column(1, 1), row(0, 1), row(1, 1), row(2, 1)];
    expect(follow(plan, alike)).toMatchObject([
      { moved: 7, lands: 1, ends: 2, continues: false },
      { moved: 1, lands: 2, ends: 2, continues: true },
      { moved: 5, lands: 3, ends: 3, continues: false },
      { moved: 8, lands: 6, ends: 6, continues: false },
    ]);
  });

  it("goes on no journey once it has arrived, though it is moved again", () => {
    // It arrives on 0, and is then taken off it and brought back.
    const plan = [column(0, 1), row(0, 1), row(0, -1)];
    expect(follow(plan, alike).slice(0, 2)).toMatchObject([
      { moved: 6, lands: 0, ends: 0, continues: false },
      { moved: 0, lands: 1, ends: 0, continues: false },
    ]);
  });

  it("is the one with the furthest to go where none gets nearer", () => {
    // Each piece of the row is brought back, so it begins and ends in place.
    const [away, back] = follow([row(0, 1), row(0, -1)], alike);
    expect(away).toMatchObject({ moved: 0, lands: 1, ends: 0 });
    expect(back).toMatchObject({ moved: 1, lands: 0, ends: 0, continues: true });
  });

  it("belongs where the finished board has such a piece, and nowhere else", () => {
    const start = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const belongs = (goal: number[]) => follow([row(0, 1)], start, goal)[0].belongs;
    expect(belongs([3, 1, 2, 4, 5, 6, 7, 8, 9])).toBe(true);
    expect(belongs(start)).toBe(false);
  });
});
