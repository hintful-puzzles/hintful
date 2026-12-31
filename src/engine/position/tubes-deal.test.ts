/**
 * Balls shuffled into tubes, dealt on the `tubing` fixture. A deal is sorted
 * by the planner of the `reaching` fixture (reaches.test.ts), whose rules are
 * Ball Sort's.
 */

import { describe, expect, it } from "vitest";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { paramsError } from "../game-id/params.ts";
import { randomNew } from "../random/index.ts";
import { positionDeal } from "./deal.ts";
import { positionParts } from "./game.ts";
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
  it.each(["4h4e2", "7h4e2", "5h4e1"])("is a full board of every color on %s", (id) => {
    const p = game.decodeParams(id);
    for (let i = 0; i < 20; i++) {
      const { desc } = deal(p, randomNew(`deal ${id} ${i}`));
      const ball = game.newState(p, desc).position.ball;
      expect(ball.length).toBe(p.w * p.h);
      expect(ball.filter((v) => v !== 0).length).toBe(
        (p.w - Number(id.slice(-1))) * p.h,
      );
    }
  });
});

describe("the most balls a board has", () => {
  const refusal = (id: string) => paramsError(game, game.decodeParams(id), true);
  it.each([
    ["10h5e1", "With empty tubes at 1, a board can have at most 48 balls."],
    ["9h5e3", "With empty tubes at 3, a board can have at most 30 balls."],
  ])("refuses %s", (id, message) => {
    expect(refusal(id)).toBe(message);
  });

  it.each(["9h5e1", "6h5e3", "10h5e2"])("lets %s through", (id) => {
    expect(refusal(id)).toBeNull();
  });
});
