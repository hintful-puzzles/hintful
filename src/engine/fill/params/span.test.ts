/**
 * A fill board sized by one number (`span`), on the `matching` fixture,
 * whose grid is `n+2` by `n+1`.
 */

import { describe, expect, it } from "vitest";
import * as matching from "../../../generated/engine/testing/fixtures/matching/matching.compiled.ts";
import { fillGame } from "../game.ts";
import { spanRefusal } from "./span.ts";

describe("a board sized by one number", () => {
  const game = fillGame("matching", matching);
  const setting = matching.deal.settings.find((s) => s.kind === "span");

  it("is that number in the ID, with a letter where it lies on its side", () => {
    for (const [id, w, h] of [
      ["6t", 7, 8],
      ["6", 8, 7],
    ] as const) {
      const p = game.decodeParams(id);
      expect([p.w, p.h, p.sizes?.["n"]]).toEqual([w, h, 6]);
      expect(game.encodeParams(p, false)).toBe(id);
    }
    expect(game.encodeParams(game.defaultParams(), true)).toBe("6tde");
  });

  it("turns on its side by swapping its width and height", () => {
    const turned = game.transposeParams?.(game.decodeParams("9t"));
    if (turned === undefined || turned === null)
      throw new Error("matching: no transpose");
    expect(game.encodeParams(turned, false)).toBe("9");
  });

  it("asks the Custom dialog for the number alone, and holds it to its range", () => {
    const kws = game.paramConfig.map((item) => item.kw);
    expect(kws).toEqual(["n", "difficulty"]);
    const p = game.decodeParams("6t");
    const item = game.paramConfig[0];
    if (item?.type !== "string") throw new Error("matching: a number is typed");
    item.set?.(p, "3");
    expect([p.w, p.h]).toEqual([4, 5]);
    expect(game.validateParams?.(p, true)).toBe(null);
    item.set?.(p, "16");
    expect(setting && spanRefusal(setting, p)).toBe(
      "Highest number must be between 1 and 15.",
    );
    expect(game.validateParams?.(p, true)).not.toBe(null);
  });
});
