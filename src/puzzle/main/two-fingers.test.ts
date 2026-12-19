import { describe, expect, it } from "vitest";
import { TwoFingers } from "./two-fingers.ts";

const THRESHOLD = 8;

/** Two fingers down, 100 px apart on one row. */
function twoDown(): TwoFingers {
  const touches = new TwoFingers(THRESHOLD);
  touches.down(1, { x: 0, y: 0 });
  touches.down(2, { x: 100, y: 0 });
  return touches;
}

describe("TwoFingers", () => {
  it("leaves one finger to the game, however far it moves", () => {
    const touches = new TwoFingers(THRESHOLD);
    touches.down(1, { x: 0, y: 0 });
    touches.move(1, { x: 300, y: 0 });
    expect(touches.frame()).toBeNull();
    expect(touches.isViews).toBe(false);
  });

  it("leaves two still fingers to the game, as a two-finger tap", () => {
    const touches = twoDown();
    touches.move(2, { x: 100 + THRESHOLD, y: 0 });
    touches.up(2);
    expect(touches.isViews).toBe(false);
  });

  it("does not count how far the first finger moved before the second landed", () => {
    const touches = new TwoFingers(THRESHOLD);
    touches.down(1, { x: 0, y: 0 });
    touches.move(1, { x: 50, y: 0 });
    touches.down(2, { x: 100, y: 0 });
    touches.move(1, { x: 52, y: 0 });
    expect(touches.isViews).toBe(false);
  });

  it("takes both fingers once either moves, with no jump", () => {
    for (const id of [1, 2]) {
      const touches = twoDown();
      touches.move(id, { x: 50, y: 40 });
      expect(touches.isViews).toBe(true);
      expect(touches.frame()).toBeNull();
    }
  });

  it("scales about the middle and moves with it, once a frame", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.frame();
    touches.move(2, { x: 180, y: 0 });
    touches.move(2, { x: 240, y: 0 });
    expect(touches.frame()).toEqual({
      factor: 2,
      at: { x: 60, y: 0 },
      by: { x: 60, y: 0 },
    });
    expect(touches.frame()).toEqual({
      factor: 1,
      at: { x: 120, y: 0 },
      by: { x: 0, y: 0 },
    });
  });

  // A browser reports each finger of a touch on its own, so a pan arrives as
  // half-steps that are each a pinch.
  it("keeps the scale of a pan taken on the first finger of a pair", () => {
    for (const order of [
      [1, 2],
      [2, 1],
    ] as const) {
      const touches = twoDown();
      const at = { 1: { x: 0, y: 0 }, 2: { x: 100, y: 0 } };
      let scale = 1;
      for (let i = 1; i <= 5; i++) {
        for (const id of order) {
          at[id] = { x: at[id].x + 9, y: at[id].y + 5 };
          touches.move(id, at[id]);
        }
        scale *= touches.frame()?.factor ?? 1;
      }
      expect(scale).toBeCloseTo(1, 12);
    }
  });

  it("steps from where the fingers were at the last frame", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.frame();
    touches.move(1, { x: -20, y: 0 });
    expect(touches.frame()?.by).toEqual({ x: -10, y: 0 });
  });

  it("keeps the last finger from the game, and pinches again with another", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.frame();
    touches.up(1);
    touches.move(2, { x: 200, y: 0 });
    expect(touches.frame()).toBeNull();
    expect(touches.isViews).toBe(true);
    touches.down(3, { x: 100, y: 0 });
    touches.move(3, { x: 0, y: 0 });
    expect(touches.frame()?.factor).toBe(2);
    touches.up(2);
    touches.up(3);
    expect(touches.isViews).toBe(false);
  });

  it("forgets a finger whose lift was lost when the next first finger lands", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.down(9, { x: 0, y: 0 }, true);
    expect(touches.isViews).toBe(false);
    touches.move(9, { x: 300, y: 0 });
    expect(touches.isViews).toBe(false);
  });

  it("ignores a third finger, and has no scale for two at one point", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.frame();
    touches.down(3, { x: 50, y: 50 });
    touches.move(3, { x: 90, y: 90 });
    expect(touches.frame()).toEqual({
      factor: 1,
      at: { x: 60, y: 0 },
      by: { x: 0, y: 0 },
    });
    touches.move(2, { x: 0, y: 0 });
    expect(touches.frame()?.factor).toBe(1);
    touches.move(2, { x: 50, y: 0 });
    expect(touches.frame()?.factor).toBe(1);
  });
});
