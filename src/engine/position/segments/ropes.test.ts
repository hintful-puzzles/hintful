/** The `ropes` segment: a board of hooked ropes written and read back, and
 * each board it refuses. */

import { describe, expect, it } from "vitest";
import {
  DESC_MALFORMED,
  DESC_NO_SOLUTION,
  DESC_REPEATED,
  DESC_TOO_SHORT,
  type DescError,
} from "../../contract/desc-error.ts";
import { randomNew } from "../../random/index.ts";
import { anyTangle, randomlyMoved, ropeBoard } from "../../testing/ropes.ts";
import { decodePosition, encodePosition, type PositionSegment } from "../desc.ts";
import type { HookedBoard } from "../hooked-ropes/board.ts";
import { hookedLayers, hookedOf } from "../hooked-ropes/layers.ts";
import { takenOut } from "../hooked-ropes/moves.ts";

const ID: readonly PositionSegment[] = [{ ropes: "peg", tangle: "tangle" }];

/** `desc` read on a grid `w` by `h` of `n` ropes. */
function read(w: number, h: number, n: number, desc: string) {
  return decodePosition(
    ID,
    { w, h, sizes: {}, variations: [] },
    desc,
    () => ({}),
    () => ({ peg: [0, 2 * n] }),
  );
}

/** The board `desc` holds, or why it is refused. */
function board(w: number, h: number, n: number, desc: string): HookedBoard | DescError {
  const parse = read(w, h, n, desc);
  if (!parse.ok) return parse.error;
  const { peg, tangle } = parse.value.position;
  return hookedOf(w, peg as Int32Array, tangle as Int32Array);
}

/** `board`'s desc. */
const written = (w: number, b: HookedBoard): string =>
  encodePosition(ID, w, { position: hookedLayers(b), dealt: {}, par: null });

describe("the ropes segment", () => {
  // Two V's caught in each other, the first over at its first crossing.
  const HOOK = "0-3:200.225;12-15:200.180/10";

  it("reads each rope's bends, and which lies over at each crossing", () => {
    const b = board(4, 4, 2, HOOK);
    if (typeof b === "string") throw new Error(b);
    expect(b.ropes.map((r) => r?.ends)).toEqual([
      [0, 3],
      [12, 15],
    ]);
    // A hair off the place written, so that no three points are in line.
    expect(b.ropes[0]?.bends[0].x).toBeCloseTo(1.5, 2);
    expect(b.ropes[0]?.bends[0].y).toBeCloseTo(1.75, 2);
    expect(b.crossings.map((c) => c.over)).toEqual([true, false]);
    expect(written(4, b)).toBe(HOOK);
  });

  it("writes and reads back a tangled board as it was", () => {
    let bends = 0;
    for (let seed = 0; seed < 20; seed++) {
      const tangled = anyTangle(4, 4, 4, randomNew(`ropes segment ${seed}`));
      expect(board(4, 4, 4, written(4, tangled))).toEqual(tangled);
      bends += tangled.ropes.reduce((n, r) => n + (r?.bends.length ?? 0), 0);
    }
    expect(bends).toBeGreaterThan(24);
  });

  it("writes and reads back boards play comes to", () => {
    const rng = randomNew("ropes segment played");
    let b = ropeBoard(
      4,
      4,
      [
        [0, 15],
        [3, 12],
        [1, 14],
      ],
      "010",
    );
    for (let i = 0; i < 60; i++) {
      b = randomlyMoved(b, rng);
      expect(board(4, 4, 3, written(4, b))).toEqual(b);
    }
  });

  it("refuses two ends in one hole", () => {
    expect(board(4, 4, 2, "0-15;0-12/")).toBe(DESC_REPEATED);
    expect(board(4, 4, 2, "0-0;3-12/")).toBe(DESC_REPEATED);
  });

  it("refuses a rope bent twice in one place", () => {
    expect(board(4, 4, 2, "0-3:200.225:200.225;12-15/00")).toBe(DESC_REPEATED);
  });

  it("refuses a bend off the board, and a desc cut short", () => {
    expect(typeof board(4, 4, 2, "0-3:400.225;12-15/")).toBe("string");
    expect(board(4, 4, 2, "0-3:200.225;12-15:200.180/1")).toBe(DESC_TOO_SHORT);
    expect(board(4, 4, 2, "0-3:200")).toBe(DESC_TOO_SHORT);
  });

  it("reads a straight rope over another's peg, which play reaches", () => {
    // Hole 5 lies on the diagonal from 0 to 15.
    const b = board(4, 4, 2, "0-15;5-7/");
    expect(typeof b === "string" ? board(4, 4, 2, "0-15;5-7/0") : b).toHaveProperty(
      "ropes",
    );
  });
});

describe("the ropes segment of a board with sockets and fixed ends", () => {
  const FULL: readonly PositionSegment[] = [
    { ropes: "peg", tangle: "tangle", homes: "home", fixed: "fixed" },
  ];
  /** `desc` read on a 4 by 4 board of two ropes, `homed` or not, and written
   * again, or why it is refused. */
  function again(desc: string, homed: boolean): string {
    const parse = decodePosition(
      FULL,
      { w: 4, h: 4, sizes: {}, variations: [] },
      desc,
      () => ({}),
      () => ({ peg: [0, 4], home: [0, homed ? 2 : 0] }),
    );
    if (!parse.ok) return parse.error;
    const { position } = parse.value;
    return encodePosition(FULL, 4, { position, dealt: {}, par: null });
  }

  it.each([
    ["neither, as a board that has no such layers", "0-3;12-15/", false],
    ["an end fixed on each rope", "0f-3;12-15f/", false],
    ["two sockets a rope", "0-3;12-15//0-5;12-15", true],
    ["both", "0f-3;12-15//0-5;12-15", true],
  ])("writes back %s", (_, desc, homed) => {
    expect(again(desc, homed)).toBe(desc);
  });

  it.each([
    ["a rope with both ends fixed", "0f-3f;12-15/", false, DESC_MALFORMED],
    ["a hole that is two sockets", "0-3;12-15//0-5;5-15", true, DESC_REPEATED],
    ["no sockets where ropes have them", "0-3;12-15/", true, DESC_TOO_SHORT],
    [
      "a fixed end away from its sockets",
      "0-3f;12-15//0-5;12-15",
      true,
      DESC_NO_SOLUTION,
    ],
  ])("refuses %s", (_, desc, homed, why) => {
    expect(again(desc, homed)).toBe(why);
  });

  it("refuses sockets where the ropes are to be taken out", () => {
    expect(again("0-3;12-15//0-5;12-15", false)).not.toContain("0-3");
  });
});

describe("a rope still held when another is taken out", () => {
  /** The owner's board: rope 0 lies over rope 10, which its peg and rope 2 both
   * hold. */
  const BOARD =
    "19-14;62-63:680.642;1-11:281.222;45-61:617.572;60-66:378.602;" +
    "23-47:619.372:587.607:688.687;26-21:283.459;59-36:293.623;22-37:649.407;" +
    "27-44:372.648;25-20:296.189;65-40:338.613:311.422/110011001010010101";

  it("lies as it lay when one across it is taken out", () => {
    // The owner's playtest: "surprising and attention grabbing".
    const before = board(8, 10, 12, BOARD);
    if (typeof before === "string") throw new Error(before);
    expect(before.crossings.some((c) => c.a === 0 && c.b === 10)).toBe(true);
    const after = takenOut(before, 0);
    expect(after.ropes[0]).toBeNull();
    expect(after.ropes.slice(1)).toEqual(before.ropes.slice(1));
  });
});
