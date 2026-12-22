/** The search over boards of hooked ropes: its lines clear the board, its
 * positions are told apart only by what a rule reads, and its budget. */

import { describe, expect, it } from "vitest";
import { randomNew } from "../random/index.ts";
import { randomlyMoved, ropeBoard } from "../testing/ropes.ts";
import { tightened } from "./hooked-ropes.ts";
import { hookedStart } from "./hooked-ropes-deal.ts";
import {
  cleared,
  clearing,
  isTakeOut,
  played,
  positionKey,
  type SearchWork,
} from "./hooked-ropes-search.ts";

const at = (x: number, y: number) => x + y * 4;

// The owner's screenshot: yellow (0) runs down from (1,1), hooked on red (1)
// and then blue (2), and up to (2,1).
const SCREENSHOT = tightened(
  ropeBoard(
    4,
    4,
    [
      [at(1, 1), at(2, 1), { x: 1.1, y: 2.1 }, { x: 1.9, y: 2.1 }],
      [at(0, 2), at(1, 3), { x: 1.3, y: 1.8 }],
      [at(3, 2), at(2, 3), { x: 1.7, y: 1.8 }],
    ],
    "1001",
  ),
);

describe("clearing", () => {
  it("clears the screenshot in two moves of an end, which no one move does, each rope taken out once free", () => {
    const out = clearing(SCREENSHOT, 200);
    if (out.kind !== "found") throw new Error(out.kind);
    expect(out.line.filter((m) => !isTakeOut(m))).toHaveLength(2);
    expect(out.line.filter(isTakeOut)).toHaveLength(3);
    expect(cleared(out.line.reduce(played, SCREENSHOT))).toBe(true);
  });

  it("takes out free ropes one by one, a board whose ropes are free with no other move", () => {
    const apart = ropeBoard(
      4,
      4,
      [
        [at(0, 0), at(0, 3)],
        [at(3, 0), at(3, 3)],
      ],
      "",
    );
    expect(clearing(apart, 3)).toEqual({
      kind: "found",
      line: [{ takeOut: 0 }, { takeOut: 1 }],
    });
  });

  it("is out of reach once its budget of positions is spent", () => {
    const work: SearchWork = { expanded: 0, children: 0 };
    expect(clearing(SCREENSHOT, 1, 1, work)).toEqual({ kind: "out-of-reach" });
    expect(work.expanded).toBe(2);
  });
});

describe("clearing in legs", () => {
  it("goes on from the nearest it came to, on a board one search gives up on", () => {
    // Boards played on at random, away from their deal.
    let [gaveUp, cleared_] = [0, 0];
    for (let seed = 0; seed < 12; seed++) {
      const rng = randomNew(`legs ${seed}`);
      const deal = {
        w: 4,
        h: 4,
        ropes: 4,
        moves: 24,
        line: [3, 7],
        budget: 100,
      } as const;
      let board = hookedStart(deal, rng);
      for (let i = 0; i < 5; i++) board = randomlyMoved(board, rng);
      if (clearing(board, 4).kind === "found") continue;
      gaveUp++;
      const out = clearing(board, 4, 20);
      if (out.kind !== "found") continue;
      cleared_++;
      expect(cleared(out.line.reduce(played, board))).toBe(true);
    }
    expect(gaveUp).toBeGreaterThan(3);
    expect(cleared_).toBeGreaterThan(gaveUp / 3);
  });
});

describe("positionKey", () => {
  const crossing = (over: string) =>
    ropeBoard(
      4,
      4,
      [
        [at(1, 0), at(1, 2)],
        [at(0, 1), at(3, 1)],
      ],
      over,
    );

  it("tells which of two ropes that cross lies over", () => {
    expect(positionKey(crossing("0"))).not.toBe(positionKey(crossing("1")));
  });

  it("is one for a hook wherever it rests", () => {
    const hook = (y: number) =>
      positionKey(
        ropeBoard(
          4,
          4,
          [
            [0, 3, { x: 1.5, y: y + 0.4 }],
            [12, 15, { x: 1.5, y }],
          ],
          "10",
        ),
      );
    expect(hook(1)).toBe(hook(1.4));
  });
});
