/**
 * A tube carried to another, by pointer and by keyboard, on the `tubing`
 * fixture: the gesture whose target is a column, as the compiler writes it.
 * The board is a pour of one ball (the fixture's move), so a source is the
 * top ball of a tube and a target its lowest empty slot.
 */

import { describe, expect, it } from "vitest";
import * as tubing from "../../generated/engine/testing/fixtures/tubing/tubing.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { opened } from "../testing/dealt.ts";
import type { PositionMove } from "./board.ts";
import { LIFT } from "./carry-input.ts";
import { positionParts } from "./game.ts";
import { tubeCenter, tubeFoot } from "./tubes-layout.ts";

const game = positionParts("tubing", tubing);
type Move = PositionMove<tubing.Move>;
const TS = game.preferredTileSize;
const W = 6;
const H = 4;

/** Five tubes of four and a spare: tube 5 is empty. */
const DESC = "caae,dada,ecbc,bdbe,debc,";

function play() {
  const board = opened(game, "5h4e1", DESC, TS);
  const middle = (t: number) => tubeCenter(board.s.board, TS, t);
  return {
    ...board,
    at: (t: number, button: number) => board.press(middle(t), button),
  };
}

/** The pour of tube `from`'s top ball into tube `to`, whose lowest slot is `row`. */
const pour = (from: number, to: number, row: number): Move => ({
  move: "pour",
  f: from,
  t: row * W + to,
});

describe("a tube carried by the pointer", () => {
  it("is dragged to its target tube, anywhere in it", () => {
    const { s, ui, at } = play();
    expect(at(2, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(2);
    expect(at(5, LEFT_DRAG)).toBe(UI_UPDATE);
    const made = at(5, LEFT_RELEASE);
    expect(made).toEqual(pour(2, 5, H - 1));
    // The tube is let go of as the pour lands.
    game.changedState?.(ui, s, game.executeMove(s, made as Move));
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is tapped and then put down by a tap on its target", () => {
    const { ui, at } = play();
    at(2, LEFT_BUTTON);
    expect(at(2, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toEqual({
      from: 2,
      dragged: false,
      pointer: null,
      again: false,
    });
    expect(at(5, LEFT_BUTTON)).toEqual(pour(2, 5, H - 1));
  });

  it("is put back by a tap on its own tube", () => {
    const { ui, at } = play();
    at(2, LEFT_BUTTON);
    at(2, LEFT_RELEASE);
    at(2, LEFT_BUTTON);
    expect(at(2, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });

  it("is replaced by the tube a tap that cannot pour into is on", () => {
    const { ui, at } = play();
    at(2, LEFT_BUTTON);
    at(2, LEFT_RELEASE);
    // Tube 0's top ball is not the one on tube 1's top, and neither is empty.
    expect(at(0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(0);
  });

  it("makes no move where it is dropped between the tubes", () => {
    const { s, ui, ds, at } = play();
    at(2, LEFT_BUTTON);
    const out = game.interpretMove(s, ui, ds, { x: 1, y: 1 }, LEFT_RELEASE);
    expect(out).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });
});

describe("a tube carried by the keyboard", () => {
  it("is picked up at the cursor and poured into the tube the cursor is moved to", () => {
    const { s, ui, key, ds } = play();
    for (let i = 0; i < 2; i++) expect(key(CURSOR_RIGHT)).toBe(UI_UPDATE);
    expect(ui.cursor?.visible).toBe(true);
    expect(ui.cursor?.x).toBe(2);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted?.from).toBe(2);
    for (let i = 0; i < 3; i++) key(CURSOR_RIGHT);
    expect(ui.cursor?.x).toBe(5);
    expect(key(CURSOR_SELECT)).toEqual(pour(2, 5, H - 1));
    expect(LIFT.of(ui).lifted).toBeNull();
    expect(game.input.keysActAt?.(s, ui, ds)).toEqual(tubeFoot(s.board, TS, 5));
  });

  it("moves between rows of tubes by the up and down arrows", () => {
    const { s, ui, key } = play();
    key(CURSOR_SELECT);
    const perRow = Math.ceil(s.board.w / 2);
    key(CURSOR_DOWN);
    expect(ui.cursor?.x).toBe(perRow);
    key(CURSOR_UP);
    expect(ui.cursor?.x).toBe(0);
    // The edge keeps the cursor where it is.
    expect(key(CURSOR_LEFT)).toBeNull();
    expect(ui.cursor?.x).toBe(0);
  });

  it("puts a picked up tube down where the cursor's tube takes none of it", () => {
    const { ui, key } = play();
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    expect(LIFT.of(ui).lifted?.from).toBe(1);
    // Tube 0 holds a different color on top.
    key(CURSOR_LEFT);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(LIFT.of(ui).lifted).toBeNull();
  });
});
