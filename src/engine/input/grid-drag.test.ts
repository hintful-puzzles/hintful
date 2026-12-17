/**
 * `GridDrag` — the shared anchor/current pair, and the four questions a game
 * used to answer for itself.
 *
 * Each `it` below is aimed at one helper, so breaking that helper fails a named
 * test rather than a scatter of them. The mutations they were checked against
 * are recorded in the change's `tasks.md`.
 */

import { describe, expect, it } from "vitest";
import {
  beginDrag,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  dragLeft,
  endDrag,
  GridDrag,
  LEFT_BUTTON,
  liveDrag,
  moveDrag,
  newDrag,
  RIGHT_BUTTON,
  startDrag,
} from "./pointer.ts";

describe("GridDrag", () => {
  it("starts idle, and says so", () => {
    const d = newDrag();
    expect(d.live).toBe(false);
    // The coordinates are meaningless while idle, but they must not read as a
    // real cell: a game that forgets to check `live` should land out of bounds
    // rather than silently on (0, 0).
    expect([d.sx, d.sy, d.ex, d.ey]).toEqual([-1, -1, -1, -1]);
  });

  it("anchors both ends where the drag began", () => {
    const d = newDrag();
    startDrag(d, 3, 7);
    expect(d.live).toBe(true);
    expect([d.sx, d.sy]).toEqual([3, 7]);
    // Both ends, not just the anchor — a game that reads the near end before
    // the first move event must see the press cell, not the last drag's.
    expect([d.ex, d.ey]).toEqual([3, 7]);
  });

  it("moves the near end and leaves the anchor alone", () => {
    const d = newDrag();
    startDrag(d, 3, 7);
    expect(moveDrag(d, 5, 7)).toBe(true);
    expect([d.sx, d.sy]).toEqual([3, 7]);
    expect([d.ex, d.ey]).toEqual([5, 7]);
  });

  it("reports a move onto the cell it was already on as no change", () => {
    // This is the predicate several games hand-rolled to avoid repainting for a
    // drag event that landed where the last one did.
    const d = newDrag();
    startDrag(d, 3, 7);
    expect(moveDrag(d, 3, 7)).toBe(false);
    expect(moveDrag(d, 4, 7)).toBe(true);
    expect(moveDrag(d, 4, 7)).toBe(false);
  });

  it("refuses to move a drag that is not running", () => {
    // A stray drag event — one whose press the game declined — must not start a
    // drag by the back door.
    const d = newDrag();
    expect(moveDrag(d, 2, 2)).toBe(false);
    expect(d.live).toBe(false);
    expect([d.ex, d.ey]).toEqual([-1, -1]);
  });

  it("ends a running drag once, and reports which call did it", () => {
    const d = newDrag();
    startDrag(d, 1, 1);
    expect(endDrag(d)).toBe(true);
    expect(d.live).toBe(false);
    // Idempotent, and the second call says it did nothing: a release arriving
    // after a cancel must not read as something to commit.
    expect(endDrag(d)).toBe(false);
  });

  it("leaves the last positions readable after it ends", () => {
    // A release commits from the positions, so ending must not clear them
    // before the game has read them.
    const d = newDrag();
    startDrag(d, 2, 4);
    moveDrag(d, 6, 4);
    endDrag(d);
    expect([d.sx, d.sy, d.ex, d.ey]).toEqual([2, 4, 6, 4]);
  });

  it("begins live, holding what its press claimed", () => {
    const d = beginDrag({ square: 4 }, { x: 3, y: 7 }, RIGHT_BUTTON);
    expect([d.live, d.button, d.sx, d.sy, d.ex, d.ey]).toEqual([
      true,
      RIGHT_BUTTON,
      3,
      7,
      3,
      7,
    ]);
    expect(d.of).toEqual({ square: 4 });
  });

  it.each([
    [LEFT_BUTTON, false, false],
    [RIGHT_BUTTON, true, false],
    [CURSOR_SELECT, false, true],
    [CURSOR_SELECT2, true, true],
  ])("reads what began it from its button (%i)", (button, secondary, keyboard) => {
    const d = beginDrag(null, { x: 0, y: 0 }, button);
    expect([d.secondary, d.keyboard]).toEqual([secondary, keyboard]);
  });

  it("is read only while it runs", () => {
    const d = beginDrag(null, { x: 0, y: 0 }, LEFT_BUTTON);
    expect(liveDrag(d)).toBe(d);
    endDrag(d);
    expect(liveDrag(d)).toBeNull();
    expect(liveDrag(null)).toBeNull();
    expect(liveDrag(undefined)).toBeNull();
  });

  it("has left its press past the slop, and not at it", () => {
    const d = beginDrag(null, { x: 10, y: 10 }, LEFT_BUTTON);
    expect(dragLeft(d, 13, 14, 5)).toBe(false);
    expect(dragLeft(d, 13, 14.1, 5)).toBe(true);
  });

  it("stays left when it comes back to its press", () => {
    const d = beginDrag(null, { x: 10, y: 10 }, LEFT_BUTTON);
    expect(dragLeft(d, 11, 10)).toBe(true);
    expect(dragLeft(d, 10, 10)).toBe(true);
  });

  it("asks whether it left without moving either end", () => {
    const d = beginDrag(null, { x: 10, y: 10 }, LEFT_BUTTON);
    dragLeft(d, 40, 40);
    expect([d.ex, d.ey]).toEqual([10, 10]);
  });

  it("has not left again once a new press starts it", () => {
    const d = newDrag();
    startDrag(d, 1, 1);
    dragLeft(d, 9, 9);
    startDrag(d, 1, 1);
    expect(d.dragged).toBe(false);
  });

  it("is recognizable by instanceof, which is how the engine finds one", () => {
    // The engine cancels a drag it finds on a `Ui` it knows nothing else about,
    // and does it by type rather than by field names — a scan keyed on a name
    // is the failure mode this collection has hit most often. If `GridDrag`
    // ever stops being a class, the midend's sweep silently finds nothing.
    const ui = { cursor: { x: 0, y: 0, visible: false }, drag: newDrag(), n: 3 };
    const found = Object.values(ui).filter((v) => v instanceof GridDrag);
    expect(found).toHaveLength(1);
    expect(found[0]).toBe(ui.drag);
  });
});
