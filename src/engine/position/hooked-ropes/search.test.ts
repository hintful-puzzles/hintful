/** The search over boards of hooked ropes: its lines clear the board, its
 * positions are told apart only by what a rule reads, and its budget. */

import { describe, expect, it } from "vitest";
import { ropeBoard } from "../../testing/ropes.ts";
import { tightened } from "./moves.ts";
import {
  finishing,
  isTakeOut,
  played,
  positionKey,
  type SearchWork,
} from "./search.ts";
import { finishedBy, TAKE_OUT } from "./task.ts";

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

describe("finishing", () => {
  it("clears the screenshot in two moves of an end, which no one move does, each rope taken out once free", () => {
    const out = finishing(SCREENSHOT, 200);
    if (out.kind !== "found") throw new Error(out.kind);
    expect(out.line.filter((m) => !isTakeOut(m))).toHaveLength(2);
    expect(out.line.filter(isTakeOut)).toHaveLength(3);
    expect(finishedBy(TAKE_OUT, out.line.reduce(played, SCREENSHOT))).toBe(true);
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
    expect(finishing(apart, 3)).toEqual({
      kind: "found",
      line: [{ takeOut: 0 }, { takeOut: 1 }],
    });
  });

  it("is out of reach once it has brought as many moves to rest as its budget", () => {
    const work: SearchWork = { settled: 0, children: 0 };
    expect(finishing(SCREENSHOT, 0, TAKE_OUT, work)).toEqual({ kind: "out-of-reach" });
    expect(work.children).toBeGreaterThan(0);
  });
});

describe("finishing a board whose ends are to be brought home", () => {
  // Two ropes that cross nowhere, one end of the first out of its socket.
  const apart = ropeBoard(
    4,
    4,
    [
      [at(0, 0), at(2, 0)],
      [at(0, 3), at(3, 3)],
    ],
    "",
  );
  const homes = apart.sockets.map((_, s) =>
    s === at(0, 0) || s === at(3, 0) ? 0 : s >= at(0, 3) && s % 3 === 0 ? 1 : -1,
  );

  it("carries the end home, and leaves the ropes on", () => {
    expect(finishing(apart, 50, { homes, fixed: [] })).toEqual({
      kind: "found",
      line: [{ rope: 0, end: 1, to: at(3, 0) }],
    });
  });

  it("moves no fixed end, and is out of reach where that end is the one astray", () => {
    const out = finishing(apart, 50, { homes, fixed: [1] });
    expect(out.kind).not.toBe("found");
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
