/** Which marks between pieces a board draws, in which color, and which piece
 * is held for a mark. */

import { describe, expect, it } from "vitest";
import { COL_ERROR, COL_HINT_OUTLINE } from "../color/roles.ts";
import { mark, phrase, unshaped } from "../contract/hint-words.ts";
import { beginDrag, LEFT_BUTTON } from "../input/pointer.ts";
import type { PositionUi } from "./input.ts";
import { heldPiece, marksShown, pressedPiece } from "./wait-draw.ts";
import { WAITS } from "./wait-input.ts";
import { WAIT, type Wait } from "./waits.ts";

const WAITING = 7;
const HELD = 8;
const colors = { wait: WAITING, held: HELD };
const wait = (w: number, on: number): Wait => ({ wait: w, on });

/** A `Ui` with `held` of the marks being made in it. */
const waiting = (held: Partial<Parameters<typeof WAITS.put>[1]>): PositionUi =>
  WAITS.start({}, { picked: null, pressed: null, ...held });

/** A press held on piece `path`, aiming at `aim`, dragged or not. */
function pressedOn(path: number, aim: number | null, dragged: boolean) {
  const drag = beginDrag({ path, aim }, { x: 0, y: 0 }, LEFT_BUTTON);
  drag.dragged = dragged;
  return drag;
}

describe("the marks a board draws", () => {
  it("are the player's, the mistakes, the hint's and the one a drag aims", () => {
    const words = unshaped(
      phrase`${mark.as("outline", WAIT, [wait(2, 3)], "the outlined mark")}.`,
      "callout",
    );
    const ui = waiting({ pressed: pressedOn(4, 5, true) });
    expect(marksShown([wait(1, 2)], [wait(1, 2)], { words }, ui, colors)).toEqual([
      [WAITING, [wait(1, 2)]],
      [COL_ERROR, [wait(1, 2)]],
      [COL_HINT_OUTLINE, [wait(2, 3)]],
      [HELD, [wait(4, 5)]],
    ]);
  });

  it("hold no aimed mark for a press that aims at nothing", () => {
    const ui = waiting({ pressed: pressedOn(4, null, true) });
    expect(marksShown([], [], null, ui, colors)[3]).toEqual([HELD, []]);
  });
});

describe("the piece held for a mark", () => {
  it("is the one picked, or dragged from", () => {
    expect(heldPiece(waiting({ picked: 3 }))).toBe(3);
    expect(heldPiece(waiting({ pressed: pressedOn(4, null, true) }))).toBe(4);
    expect(heldPiece(waiting({ picked: 3, pressed: pressedOn(4, null, false) }))).toBe(
      3,
    );
  });

  it("is not the one a press rests on, which is traced instead", () => {
    expect(pressedPiece(waiting({ pressed: pressedOn(4, null, false) }))).toBe(4);
    expect(pressedPiece(waiting({ pressed: pressedOn(4, null, true) }))).toBeNull();
  });
});
