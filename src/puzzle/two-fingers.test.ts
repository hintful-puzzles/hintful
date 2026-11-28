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
    expect(touches.move(1, { x: 300, y: 0 })).toBeNull();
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
      expect(touches.move(id, { x: 50, y: 40 })).toBeNull();
      expect(touches.isViews).toBe(true);
    }
  });

  it("scales about the middle and moves with it", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    expect(touches.move(2, { x: 240, y: 0 })).toEqual({
      factor: 2,
      at: { x: 60, y: 0 },
      by: { x: 60, y: 0 },
    });
  });

  it("keeps the last finger from the game, and pinches again with another", () => {
    const touches = twoDown();
    touches.move(2, { x: 120, y: 0 });
    touches.up(1);
    expect(touches.move(2, { x: 200, y: 0 })).toBeNull();
    expect(touches.isViews).toBe(true);
    touches.down(3, { x: 100, y: 0 });
    expect(touches.move(3, { x: 0, y: 0 })?.factor).toBe(2);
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
    touches.down(3, { x: 50, y: 50 });
    expect(touches.move(3, { x: 90, y: 90 })).toBeNull();
    expect(touches.move(2, { x: 0, y: 0 })?.factor).toBe(1);
    expect(touches.move(2, { x: 50, y: 0 })?.factor).toBe(1);
  });
});
