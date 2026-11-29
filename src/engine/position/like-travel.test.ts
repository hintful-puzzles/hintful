/** How far a board of like pieces is from finished, against every matching. */

import { describe, expect, it } from "vitest";
import { randomNew, randomUpto } from "../random/index.ts";
import { likeTravel, makeMatcher } from "./like-travel.ts";

/** The least cost of matching the rows from `row` to the columns left. */
function least(cost: Int32Array, k: number, row = 0, taken = 0): number {
  if (row === k) return 0;
  const each = Array.from({ length: k }, (_, j) =>
    taken & (1 << j)
      ? Number.POSITIVE_INFINITY
      : cost[row * k + j] + least(cost, k, row + 1, taken | (1 << j)),
  );
  return Math.min(...each);
}

describe("like pieces matched to their places", () => {
  it("cost the least of any matching, whatever was matched before", () => {
    const rng = randomNew("matching");
    const match = makeMatcher(5);
    for (let n = 0; n < 200; n++) {
      const k = 1 + randomUpto(rng, 5);
      const cost = Int32Array.from({ length: k * k }, () => randomUpto(rng, 9));
      expect(match(cost, k)).toBe(least(cost, k));
    }
  });

  it("are matched on each board afresh, and to their own kind's places", () => {
    // Five cells in a row, as far apart as their places along it.
    const travel = Int32Array.from({ length: 25 }, (_, i) =>
      Math.abs(Math.floor(i / 5) - (i % 5)),
    );
    const distance = likeTravel([7, 7, 2, 7, 4], travel);
    const of = (...board: number[]): number => distance(Int32Array.from(board));
    expect(of(7, 7, 2, 7, 4)).toBe(0);
    // The last 7 stays put, and one of the others goes one.
    expect(of(7, 2, 7, 7, 4)).toBe(2);
    expect(of(4, 7, 2, 7, 7)).toBe(8);
    expect(of(7, 7, 2, 7, 4)).toBe(0);
  });

  it("are not matched in order where that is further, round an edge", () => {
    // Five cells in a ring. The like pieces on 1 and 4 are wanted on 0 and 1:
    // in order that is 1 and 2, and with the piece on 1 left there it is 1.
    const ring = Int32Array.from({ length: 25 }, (_, i) => {
      const apart = Math.abs(Math.floor(i / 5) - (i % 5));
      return Math.min(apart, 5 - apart);
    });
    const distance = likeTravel([7, 7, 1, 2, 3], ring);
    // The 1, 2 and 3 are each one from their place.
    expect(distance(Int32Array.of(3, 7, 2, 1, 7))).toBe(1 + 1 + 1 + 1);
  });
});
