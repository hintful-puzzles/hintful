/** The `ropes` segment: a board of hooked ropes written and read back, and
 * each board it refuses. */

import { describe, expect, it } from "vitest";
import {
  DESC_CRAMPED,
  DESC_REPEATED,
  DESC_TOO_SHORT,
  DESC_UNPAIRED_HOOK,
  type DescError,
} from "../../contract/desc-error.ts";
import { randomNew } from "../../random/index.ts";
import { decodePosition, encodePosition, type PositionSegment } from "../desc.ts";
import type { HookedBoard } from "../hooked-ropes.ts";
import { type HookedDeal, hookedStart } from "../hooked-ropes-deal.ts";
import { hookedLayers, hookedOf } from "../hooked-ropes-layers.ts";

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
  it("reads a hook as one contact on both ropes, each with its leg over", () => {
    // Two diagonals of a 4 by 4 grid, hooked where they cross.
    const b = board(4, 4, 2, "0-15:0a;3-12:0b/1");
    if (typeof b === "string") throw new Error(b);
    expect(b.ropes).toEqual([
      { ends: [0, 15], hooks: [{ id: 0, rope: 1, overLeg: 0 }] },
      { ends: [3, 12], hooks: [{ id: 0, rope: 0, overLeg: 1 }] },
    ]);
    expect(b.above).toEqual([
      [false, true],
      [false, false],
    ]);
  });

  it("numbers contacts in order of first appearance, so a board has one desc", () => {
    const b = board(4, 4, 2, "0-15:7b;3-12:7a/0");
    if (typeof b === "string") throw new Error(b);
    expect(written(4, b)).toBe("0-15:0b;3-12:0a/0");
  });

  it("writes and reads back every dealt board as it was", () => {
    const deal: HookedDeal = {
      w: 4,
      h: 4,
      ropes: 3,
      moves: 16,
      line: [3, 5],
      budget: 500,
    };
    let hooks = 0;
    for (let seed = 0; seed < 8; seed++) {
      const dealt = hookedStart(deal, randomNew(`ropes segment ${seed}`));
      const desc = written(4, dealt);
      const back = board(4, 4, 3, desc);
      expect(back).toEqual(dealt);
      hooks += dealt.ropes.reduce((n, r) => n + (r?.hooks.length ?? 0), 0);
    }
    // The boards held contacts to write.
    expect(hooks).toBeGreaterThan(8);
  });

  it("refuses two ends in one hole", () => {
    expect(board(4, 4, 2, "0-15:0a;0-12:0b/1")).toBe(DESC_REPEATED);
    expect(board(4, 4, 2, "0-0:0a;3-12:0b/1")).toBe(DESC_REPEATED);
  });

  it("refuses a contact not on two ropes once each", () => {
    expect(board(4, 4, 2, "0-15:0a;3-12:1b/1")).toBe(DESC_UNPAIRED_HOOK);
    expect(board(4, 4, 2, "0-15:0a0b;3-12/1")).toBe(DESC_UNPAIRED_HOOK);
    expect(board(4, 4, 3, "0-15:0a;3-12:0b;1-13:0a/111")).toBe(DESC_UNPAIRED_HOOK);
  });

  it("reads a straight rope over another's peg, which play reaches", () => {
    // Socket 5 lies on the diagonal from 0 to 15: the drawing takes the rope
    // round the peg, crossing the peg's rope where it is seen to lie on top.
    expect(typeof board(4, 4, 2, "0-15;5-7/0")).not.toBe("string");
  });

  it("refuses a coil with no room for its crossings", () => {
    // The first rope wound twice round the second, which runs from hole 4 to
    // hole 6, with its end in hole 5 between them; from hole 8 the coil fits.
    expect(board(4, 4, 2, "5-0:0a1b;4-6:1b0a/0")).toBe(DESC_CRAMPED);
    expect(board(4, 4, 2, "8-0:0a1b;4-6:1b0a/0")).toHaveProperty("ropes");
  });

  it("refuses a desc cut short", () => {
    expect(board(4, 4, 2, "0-15:0a;3-12:0b/")).toBe(DESC_TOO_SHORT);
    expect(board(4, 4, 2, "0-15:0a")).toBe(DESC_TOO_SHORT);
  });
});
