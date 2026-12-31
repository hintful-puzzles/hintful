/**
 * Solve on a board of points, on the `webbing` fixture: every point placed on
 * a drawing with no lines crossing, the deal's or one made from the lines.
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import { positionDeal } from "../position/deal.ts";
import { positionParts } from "../position/game.ts";
import { randomNew } from "../random/index.ts";
import { readLayout, writeLayout } from "./layout.ts";

const game = positionParts("webbing", webbing);
const deal = positionDeal(webbing);

const solve = (n: string, desc: string, aux?: string) => {
  const at = game.newState(game.decodeParams(n), desc);
  return { at, result: game.solve?.(at, at, aux) };
};
const solved = (n: string, desc: string, aux?: string) => {
  const { at, result } = solve(n, desc, aux);
  if (!result?.ok) throw new Error("no solution");
  return game.executeMove(at, result.move);
};
const dealt = (n: string) => deal(game.decodeParams(n), randomNew(`solve-${n}`));

describe("Solve", () => {
  it("places every point on a drawing with no lines crossing", () => {
    for (const n of ["4", "6", "25"]) {
      const end = solved(n, dealt(n).desc);
      expect(game.status(end)).toBe("solved");
      expect(end.count).toBe(Number(n));
    }
  });

  it("lands on the answer the deal kept, where there is one", () => {
    const { desc, aux } = dealt("12");
    const kept = solved("12", desc, aux);
    expect(game.status(kept)).toBe("solved");
    // The answer fills the board, and is not the drawing made from the lines.
    expect(kept.position).not.toEqual(solved("12", desc).position);
  });

  it("turns the drawing the way round that is nearest the board", () => {
    const { desc, aux } = dealt("12");
    const once = solved("12", desc, aux);
    const again = game.solve?.(once, once, aux);
    if (!again?.ok) throw new Error("no solution");
    expect(game.executeMove(once, again.move).position).toEqual(once.position);
  });

  it("says a graph that cannot be drawn apart has no solution", () => {
    const k5 = "0-1,0-2,0-3,0-4,1-2,1-3,1-4,2-3,2-4,3-4";
    const { at, result } = solve("5", k5);
    expect(result).toEqual({ ok: false, error: NO_SOLUTION });
    expect(game.mistakes?.noSolution?.(at)).toBe(true);
    expect(game.mistakes?.noSolution?.(solve("12", dealt("12").desc).at)).toBe(false);
  });
});

describe("the answer a deal keeps", () => {
  it("reads back as it was written", () => {
    const pts = [
      { x: 1, y: 3, d: 2 },
      { x: 5, y: 7, d: 2 },
    ];
    expect(readLayout(writeLayout(pts), 2)).toEqual(pts);
  });

  it.each([
    ["too few numbers", "1,3,2"],
    ["a fraction", "1.5,3,2,5,7,2"],
    ["a denominator of 0", "1,3,0,5,7,2"],
    ["no numbers", "S;P0:1,3/2"],
  ])("is refused with %s", (_, aux) => {
    expect(readLayout(aux, 2)).toBeNull();
  });
});
