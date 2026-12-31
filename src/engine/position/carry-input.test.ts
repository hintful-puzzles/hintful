/**
 * A move carried from one cell to another, by pointer and by keyboard, on the
 * `lifting` fixture: the gesture its description states, as the compiler
 * writes it.
 */

import { describe, expect, it } from "vitest";
import * as lifting from "../../generated/engine/testing/fixtures/lifting/lifting.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { opened } from "../testing/dealt.ts";
import type { PositionMove } from "./board.ts";
import { LIFT } from "./carry-input.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";

const game = positionParts("lifting", lifting);
type Move = PositionMove<lifting.Move>;

const TS = game.preferredTileSize;
const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** The peg at the corner with pegs beside it on both sides: it hops right
 * over `(1, 0)`, down over `(0, 1)`, and to `(1, 1)` over either:
 * `11.`, `1..`, `...`. */
const CORNER = "1,1,0,1,0,0,0,0,0";
/** Three pegs in a row, each with a hop: `111`, `...`, `...`. */
const ROW = "1,1,1,0,0,0,0,0,0";

const hop = (f: number, o: number, t: number): Move => ({ move: "hop", f, o, t });

/** A board the player has touched nothing of, and what a player does. */
function play(desc = CORNER) {
  const board = opened(game, "3x3", desc, TS);
  return {
    ...board,
    at: (x: number, y: number, button: number) => board.press(middle(x, y), button),
  };
}

describe("a piece carried by the pointer", () => {
  it("is dragged to its target and makes that move", () => {
    const { s, ui, at } = play();
    expect(at(0, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(0);
    expect(at(1, 0, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.pointer).toEqual(middle(1, 0));
    const made = at(2, 0, LEFT_RELEASE);
    expect(made).toEqual(hop(0, 1, 2));
    const end = game.executeMove(s, made as Move);
    expect([...end.position.grid]).toEqual([0, 0, 1, 1, 0, 0, 0, 0, 0]);
    // The piece is let go of as the move lands.
    game.changedState?.(ui, s, end);
    expect(LIFT.of(ui).lifted).toBeNull();
    expect(ui.returned).toBe(false);
  });

  it("goes back from where a drag lets go of it with no move there", () => {
    const { ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    at(1, 0, LEFT_DRAG);
    expect(at(1, 1, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
    expect(ui.returned).toBe(true);
    // Said of that input alone.
    at(2, 2, LEFT_BUTTON);
    expect(ui.returned).toBe(false);
  });

  it("is tapped and then put down by a tap on its target", () => {
    const { ui, at } = play();
    expect(at(0, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(at(0, 0, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toEqual({
      from: 0,
      dragged: false,
      pointer: null,
      again: false,
    });
    expect(at(0, 2, LEFT_BUTTON)).toEqual(hop(0, 3, 6));
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is put back by a tap on itself", () => {
    const { ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    at(0, 0, LEFT_RELEASE);
    expect(at(0, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(at(0, 0, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is replaced by the piece a tap that cannot put it down is on", () => {
    const { ui, at } = play(ROW);
    at(0, 0, LEFT_BUTTON);
    at(0, 0, LEFT_RELEASE);
    // The peg on (2, 0) only hops to (1, 1), which the first cannot go to.
    expect(at(2, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(2);
    at(2, 0, LEFT_RELEASE);
    expect(at(1, 1, LEFT_BUTTON)).toEqual(hop(2, 1, 4));
  });

  it("lets go of a piece where the tap is on no piece and no target", () => {
    const { ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    at(0, 0, LEFT_RELEASE);
    expect(at(2, 2, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
    // Nothing lifted, nothing there to press: nothing happens.
    expect(at(2, 2, LEFT_BUTTON)).toBeNull();
  });

  it("makes no move where it is let go on no target, or off the board", () => {
    const { s, ui, ds, at } = play();
    at(0, 0, LEFT_BUTTON);
    expect(at(2, 2, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
    at(0, 0, LEFT_BUTTON);
    const off = { x: -50, y: -50 };
    expect(game.interpretMove(s, ui, ds, off, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("makes no move where two legal moves fit its source and target", () => {
    const { ui, at } = play();
    at(0, 0, LEFT_BUTTON);
    // `(1, 1)` is two hops away over either neighbor.
    expect(at(1, 1, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is not lifted from a hole", () => {
    const { ui, at } = play();
    expect(at(2, 2, LEFT_BUTTON)).toBeNull();
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is lifted with no hop to make, and goes back where it is let go", () => {
    const { ui, at } = play();
    expect(at(1, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(1);
    expect(at(1, 2, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });
});

describe("a piece carried by the keyboard", () => {
  it("is picked up and put down by the arrow that goes its way", () => {
    const { s, ui, key } = play();
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toEqual({
      from: 0,
      dragged: false,
      pointer: null,
      again: false,
    });
    const made = key(CURSOR_RIGHT);
    expect(made).toEqual(hop(0, 1, 2));
    expect(LIFT.of(ui).lifted).toBeNull();
    expect([ui.cursor?.x, ui.cursor?.y]).toEqual([2, 0]);
    expect(game.executeMove(s, made as Move).count).toBe(1);
  });

  it("makes the move the pointer's drag does, where the arrow names it", () => {
    const keys = play();
    keys.key(CURSOR_SELECT);
    const walked = keys.key(CURSOR_DOWN);
    const drag = play();
    drag.at(0, 0, LEFT_BUTTON);
    expect(walked).toEqual(drag.at(0, 2, LEFT_RELEASE));
  });

  it("is put back by the key again, and by Escape", () => {
    const { ui, key } = play();
    key(CURSOR_SELECT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
    key(CURSOR_SELECT);
    expect(key(ESCAPE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is put down where it was by an arrow that goes where no hop does", () => {
    const { ui, key } = play();
    key(CURSOR_SELECT);
    // Up, off the board: no hop that way.
    expect(key(CURSOR_UP)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("walks the cursor while nothing is lifted, and lifts nothing from a hole", () => {
    const { ui, key } = play();
    key(CURSOR_SELECT);
    key(CURSOR_SELECT);
    expect(key(CURSOR_RIGHT)).toBe(UI_UPDATE);
    // `(1, 0)` is a peg with no hop of its own, which comes up all the same.
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(1);
    key(CURSOR_SELECT);
    key(CURSOR_DOWN);
    expect(key(CURSOR_SELECT)).toBeNull();
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is let go of when the board changes under it", () => {
    const { s, ui, key } = play();
    key(CURSOR_SELECT);
    game.changedState?.(ui, null, s);
    expect(LIFT.of(ui).lifted).toBeNull();
  });
});
