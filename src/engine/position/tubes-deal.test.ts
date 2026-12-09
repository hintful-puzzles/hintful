/**
 * Balls shuffled into tubes, dealt on the `tubing` fixture. The hand-written
 * Ball Sort's search is the oracle that a deal sorts, until it is flipped.
 */

import { describe, expect, it } from "vitest";
import { Reach } from "../../games/ballsort/solver.ts";
import * as ballsort from "../../games/ballsort/state.ts";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { paramsError } from "../game-id/params.ts";
import { randomNew } from "../random/index.ts";
import { positionDeal, positionParts } from "./game.ts";
import { tubesStart } from "./tubes-deal.ts";

const game = positionParts("tubing", tubing);
const deal = positionDeal(tubing);

describe("balls shuffled into the first tubes", () => {
  it("holds every color as many balls as a tube, in the first tubes, no tube of one color", () => {
    for (let i = 0; i < 40; i++) {
      const w = 6;
      const h = 4;
      const layer = tubesStart(w, h, 4, randomNew(`tubes ${i}`));
      for (let c = 1; c <= 4; c++) expect(layer.filter((v) => v === c).length).toBe(h);
      for (let t = 0; t < w; t++) {
        const column = Array.from({ length: h }, (_, y) => layer[y * w + t]);
        expect(column.every((v) => v === 0) || t < 4).toBe(true);
        if (t < 4) {
          expect(column.every((v) => v !== 0)).toBe(true);
          expect(new Set(column).size).toBeGreaterThan(1);
        }
      }
    }
  });
});

describe("a board where a tube of one color is likely", () => {
  it("is dealt again until none is", () => {
    for (let i = 0; i < 40; i++) {
      const layer = tubesStart(3, 2, 2, randomNew(`likely ${i}`));
      for (let t = 0; t < 2; t++)
        expect(new Set([layer[t], layer[3 + t]]).size).toBe(2);
    }
  });
});

describe("the board a game deals", () => {
  const sorted = (id: string, seed: string) => {
    const p = game.decodeParams(id);
    const { desc } = deal(p, randomNew(seed));
    const by = ballsort.newState(ballsort.decodeParams(id), desc);
    expect(game.newState(p, desc).position.ball.length).toBe(by.ball.length);
    return Reach.of(by)?.distance(by) ?? null;
  };

  it.each(["4h4e2", "7h4e2"])("is sorted by the search on %s, 100 seeds", (id) => {
    for (let i = 0; i < 100; i++) expect(sorted(id, `deal ${id} ${i}`)).not.toBeNull();
  });

  it("deals a desc the hand-written reader reads, on one empty tube", () => {
    for (let i = 0; i < 20; i++) {
      const p = game.decodeParams("5h4e1");
      const { desc } = deal(p, randomNew(`one ${i}`));
      expect(() =>
        ballsort.newState(ballsort.decodeParams("5h4e1"), desc),
      ).not.toThrow();
    }
  });
});

describe("the most balls a board has", () => {
  const refusal = (id: string) => paramsError(game, game.decodeParams(id), true);
  it.each(["10h5e1", "9h5e3"])("refuses %s as the hand-written params do", (id) => {
    const by = ballsort.validateParams(ballsort.decodeParams(id), true);
    expect(by).not.toBeNull();
    expect(refusal(id)).toBe(
      `With empty tubes at ${id.endsWith("e1") ? 1 : 3}, a board can have at most ${id.endsWith("e1") ? 48 : 30} balls.`,
    );
  });

  it.each(["9h5e1", "6h5e3", "10h5e2", "10h5e3"])("lets %s through", (id) => {
    expect(ballsort.validateParams(ballsort.decodeParams(id), true) === null).toBe(
      refusal(id) === null,
    );
  });
});
