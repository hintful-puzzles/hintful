/**
 * Holding a piece, by pointer and by keyboard, on the `hauling` fixture: the
 * gesture its description states, as the compiler writes it.
 */

import { describe, expect, it } from "vitest";
import * as hauling from "../../generated/engine/testing/fixtures/hauling/hauling.compiled.ts";
import { DRAFT_HINT, UI_UPDATE } from "../contract/game.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { opened } from "../testing/dealt.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import type { PositionMove } from "./board.ts";
import { positionParts } from "./game.ts";
import { HOLD } from "./hold.ts";
import { border } from "./render.ts";

const game = positionParts("hauling", hauling);
type Move = PositionMove<hauling.Move>;

const TS = game.preferredTileSize;
const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** Crate 1 goes right and then down, between the walls and crate 2:
 * `11..`, `##..`, `##.2`. */
const CORNER = "md1e2w2e2w2ea";

/** A board the player has touched nothing of, and what a player does. */
function play(desc = CORNER, params = "4x3") {
  const { s, ui, press, key } = opened(game, params, desc, TS);
  return {
    s,
    ui,
    at: (x: number, y: number, button: number) => press(middle(x, y), button),
    key,
    cursor: () => [ui.cursor?.x, ui.cursor?.y, ui.cursor?.visible],
  };
}

describe("a piece held by the pointer and by the keyboard", () => {
  it("makes one equal move of one journey round a corner", () => {
    const drag = play();
    // By its second square, let go where that square lands.
    expect(drag.at(1, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(drag.at(3, 1, LEFT_DRAG)).toBe(UI_UPDATE);
    const dragged = drag.at(3, 1, LEFT_RELEASE);

    const keys = play();
    expect(keys.key(CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(keys.key(CURSOR_SELECT)).toBe(UI_UPDATE);
    for (const k of [CURSOR_RIGHT, CURSOR_RIGHT, CURSOR_DOWN])
      expect(keys.key(k)).toBe(UI_UPDATE);
    expect(keys.cursor()).toEqual([3, 1, true]);
    const walked = keys.key(CURSOR_SELECT);

    expect(dragged).toEqual({ hold: 0, to: 6 });
    expect(walked).toEqual(dragged);
    expect(HOLD.of(drag.ui).held).toBeNull();
    expect(HOLD.of(keys.ui).held).toBeNull();
    const end = game.executeMove(drag.s, dragged as Move);
    expect([...end.position.crate]).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 2]);
    expect(end.count).toBe(1);
  });

  it("is no move where the piece is put down where it was picked up", () => {
    const { ui, at, key } = play();
    at(0, 0, LEFT_BUTTON);
    expect(at(0, 0, LEFT_DRAG)).toBeNull();
    expect(at(0, 0, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held).toBeNull();

    key(CURSOR_SELECT);
    key(CURSOR_RIGHT);
    key(CURSOR_LEFT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held).toBeNull();
  });
});

describe("a dragged piece", () => {
  it("follows to the nearest place it can reach, past the board's edge too", () => {
    const { ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    // Square 8 is a wall; crate 1 reaches 0, 1, 2 and 6, and 0 is nearest.
    expect(at(0, 2, LEFT_DRAG)).toBeNull();
    expect(at(9, 1, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held?.at).toBe(6);
    expect(at(-9, -9, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held?.at).toBe(0);
  });

  it("keeps the square it is held by under the pointer", () => {
    const { ui, at } = play();
    at(1, 0, LEFT_BUTTON);
    expect(at(1, 0, LEFT_DRAG)).toBeNull();
    expect(at(2, 0, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held?.at).toBe(1);
  });

  it("is the leftmost and then the upper place of several as near", () => {
    // A crate in the middle of an open board, whose wall is under the pointer.
    const { ui, at } = play("me3we4", "3x3");
    at(0, 0, LEFT_BUTTON);
    at(1, 1, LEFT_DRAG);
    expect(HOLD.of(ui).held?.at).toBe(3);
  });

  it("has the position there, which is what its move makes", () => {
    const { s, ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    at(2, 1, LEFT_DRAG);
    expect(HOLD.of(ui).held?.reach.get(6)).toEqual(
      game.executeMove(s, { hold: 0, to: 6 }).position,
    );
  });

  it("is none where the press is on no piece, off the board or not a press", () => {
    const { ui, at } = play();
    for (const [x, y] of [
      [2, 0],
      [0, 1],
      [-1, 0],
      [4, 0],
      [0, 3],
    ]) {
      expect(at(x, y, LEFT_BUTTON)).toBeNull();
      expect(at(0, 0, LEFT_DRAG)).toBeNull();
      expect(at(0, 0, LEFT_RELEASE)).toBeNull();
    }
    expect(HOLD.of(ui).held).toBeNull();
  });

  it("takes over from the keyboard, whose piece it puts back", () => {
    const { ui, at, key, cursor } = play();
    key(CURSOR_SELECT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    key(CURSOR_SELECT);
    key(CURSOR_RIGHT);
    expect(at(2, 1, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held).toBeNull();
    expect(cursor()[2]).toBe(false);
    expect(at(2, 1, LEFT_DRAG)).toBeNull();
  });
});

describe("a piece held at the cursor", () => {
  it("takes no step out of its reach, and is still held", () => {
    const { ui, key, cursor } = play();
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    // Off the board up and to the left, and down onto a wall.
    for (const k of [CURSOR_UP, CURSOR_LEFT, CURSOR_DOWN]) expect(key(k)).toBeNull();
    expect(HOLD.of(ui).held?.at).toBe(0);
    expect(cursor()).toEqual([1, 0, true]);
  });

  it("does not step from one side of the board round to the other", () => {
    const { ui, key } = play("e2me3", "3x2");
    key(CURSOR_RIGHT);
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    expect(HOLD.of(ui).held?.reach.has(3)).toBe(true);
    expect(key(CURSOR_RIGHT)).toBeNull();
    expect(HOLD.of(ui).held?.at).toBe(2);
  });

  it("goes back with the cursor when canceled, and a second cancel hides it", () => {
    const { ui, key, cursor } = play();
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    key(CURSOR_RIGHT);
    expect(cursor()).toEqual([2, 0, true]);
    expect(key(ESCAPE)).toBe(UI_UPDATE);
    expect(HOLD.of(ui).held).toBeNull();
    expect(cursor()).toEqual([1, 0, true]);
    expect(key(ESCAPE)).toBe(UI_UPDATE);
    expect(cursor()).toEqual([1, 0, false]);
    expect(key(ESCAPE)).toBeNull();
  });

  it("is none on an empty square, where a select only shows the cursor", () => {
    const { ui, key, cursor } = play("eme4", "3x2");
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(cursor()).toEqual([0, 0, true]);
    expect(key(CURSOR_SELECT)).toBeNull();
    expect(HOLD.of(ui).held).toBeNull();
  });
});

describe("a held piece when the board changes", () => {
  it("is dropped by an undo, and the cursor stays", () => {
    let ui: ReturnType<typeof game.newUi> = {};
    const { midend } = driveMidend({
      ...game,
      newUi: (s: ReturnType<typeof game.newState>) => {
        ui = game.newUi(s);
        return ui;
      },
      deal: { finishesByDeduction: () => true },
      newDesc: () => ({ desc: CORNER }),
      hint: DRAFT_HINT,
      solve: () => ({ ok: false, error: NO_SOLUTION }),
    });
    expect(midend.newGameFromId(`4x3:${CORNER}`)).toBeNull();
    midend.size({ w: 1000, h: 1000 });
    const key = (button: number) => midend.processInput(0, 0, button);
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    // Moved to squares 1 and 2; now held again and taken on.
    key(CURSOR_SELECT);
    key(CURSOR_RIGHT);
    expect(HOLD.of(ui).held).toMatchObject({ from: 1, at: 2 });
    midend.undo();
    expect(HOLD.of(ui).held).toBeNull();
    expect(ui.cursor).toEqual({ x: 3, y: 0, visible: true });
    // Crate 1 is back on squares 0 and 1, and is held from there.
    for (const k of [CURSOR_LEFT, CURSOR_LEFT, CURSOR_SELECT]) key(k);
    expect(HOLD.of(ui).held).toMatchObject({ from: 0, at: 0, grip: { x: 1, y: 0 } });
  });
});
