/**
 * A fewest and a most the params give as one field (`params/range.ts`), the
 * grid's sides written after their letters, a game of one tier and the status
 * line's counts, on the `sounding` fixture.
 */

import { describe, expect, it } from "vitest";
import * as sounding from "../../generated/engine/testing/fixtures/sounding/sounding.compiled.ts";
import { DIFFICULTY_KW } from "../contract/difficulty.ts";
import type { ParamConfigItem } from "../contract/game.ts";
import { seeded } from "../testing/dealt.ts";
import { statusAt } from "../testing/status-at.ts";
import { fillGame } from "./game.ts";
import type { FillParams } from "./game-id.ts";

const game = fillGame("sounding", sounding);
const field = game.paramConfig?.find((i) => i.kw === "no-of-stones") as Extract<
  ParamConfigItem<FillParams>,
  { type: "string" }
>;
const read = (s: string) => game.decodeParams(s);
const sizes = (s: string) => read(s).sizes;

describe("a range setting", () => {
  it("writes each end after its letter, the sides after theirs", () => {
    for (const id of ["w5h6m3M6", "w4h4m2M2"])
      for (const full of [false, true])
        expect(game.encodeParams(read(id), full)).toBe(id);
    expect(read("w5h6m3M6")).toMatchObject({
      w: 5,
      h: 6,
      sizes: { fewest: 3, most: 6 },
    });
    // An end the params leave out keeps its default.
    expect(sizes("w5h5m2")).toEqual({ fewest: 2, most: 4 });
    // The one tier's letter is read, and never written.
    expect(game.encodeParams(read("w5h5m1M2de"), true)).toBe("w5h5m1M2");
  });

  it("is one field, one number or two", () => {
    const p = read("w5h5m3M6");
    expect(field.get(p)).toBe("3-6");
    field.set(p, "2");
    expect([field.get(p), p.sizes]).toEqual(["2", { fewest: 2, most: 2 }]);
    field.set(p, "1-4");
    expect(p.sizes).toEqual({ fewest: 1, most: 4 });
    const words = field.label?.slot === "tail" ? field.label.words : null;
    expect([words?.(p), words?.(read("w5h5m1M1"))]).toEqual(["1-4 stones", "1 stone"]);
  });

  it("is in order, and under the squares where a board is dealt", () => {
    const refusal = (s: string, full = true) =>
      game.validateParams?.(read(s), full) ?? null;
    expect(refusal("w4h4m0M2")).toBe("No. of stones must be at least 1.");
    expect(refusal("w4h4m3M2")).toBe(
      "No. of stones may not have a minimum greater than its maximum.",
    );
    const under = "No. of stones must be less than the number of squares, 16.";
    expect(refusal("w4h4m16M16")).toBe(under);
    expect(refusal("w4h4m1M16")).toBe(under);
    // An ID's board is already dealt: a most past the squares harms nothing.
    expect(refusal("w4h4m1M16", false)).toBeNull();
    expect(refusal("w4h4m1M15")).toBeNull();
  });

  it("offers no difficulty where there is one", () => {
    expect(game.paramConfig?.map((i) => i.kw)).not.toContain(DIFFICULTY_KW);
    expect(game.deal.tiers).toBeUndefined();
  });

  it("is said by the status line, beside what is on the board", () => {
    const p = read("w4h4m1M3");
    const board = seeded(game, p, "status").state;
    const marked = game.executeMove(board, { set: [0, 1, 5, 2] });
    expect(statusAt(game, marked, game.newUi(marked))).toContain("Stones: 1 / 1-3");
  });
});
