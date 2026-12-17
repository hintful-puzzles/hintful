/**
 * Aiming a token, by key, by the octant of a press and by a drag from the
 * token, on the `gliding` fixture: the gesture its description states, as the
 * compiler writes it.
 */

import { describe, expect, it } from "vitest";
import * as gliding from "../../generated/engine/testing/fixtures/gliding/gliding.compiled.ts";
import * as walking from "../../generated/engine/testing/fixtures/walking/walking.compiled.ts";
import { UI_UPDATE } from "../contract/game.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  cancelDrags,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  liveDrag,
} from "../input/pointer.ts";
import { OCTANTS, octantOf } from "./aim-input.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";

const game = positionParts("gliding", gliding);
const TS = game.preferredTileSize;
const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** Floor, gem, mine, stop and wall along the top; the ball at (2, 1), cell 7,
 * which has a wall on its left. */
const KINDS = "bgmswwwbbwwwbbbbbbbb";

function play() {
  const base = game.newState(game.decodeParams("5x4"), KINDS.replace("s", "S"));
  // A desc starts the ball on a stop square; this one rests on the floor.
  const ball = new Int32Array(base.position.ball.length);
  ball[7] = 1;
  const s = { ...base, position: { ...base.position, ball } };
  const ui = game.newUi(s);
  const ds = game.newDrawState(s, TS);
  return {
    s,
    ui,
    ds,
    at: (x: number, y: number, button: number) =>
      game.interpretMove(s, ui, ds, middle(x, y), button),
    key: (button: number) => game.interpretMove(s, ui, ds, { x: 0, y: 0 }, button),
  };
}

const slide = (n: number) => ({ move: "slide", b: 7, n });

describe("a token aimed by key, press and drag", () => {
  it("is sent the way an arrow key or a digit names, where the rules allow", () => {
    const p = play();
    expect(p.key(CURSOR_RIGHT)).toEqual(slide(8));
    expect(p.key(CURSOR_UP)).toEqual(slide(2));
    // The top row's nine, read as the pad's: north-east.
    expect(p.key("9".charCodeAt(0))).toEqual(slide(3));
    // A wall beside it, a digit that is no direction, and a key that is none.
    expect(p.key(CURSOR_LEFT)).toBeNull();
    expect(p.key("5".charCodeAt(0))).toBeNull();
    expect(p.key("a".charCodeAt(0))).toBeNull();
  });

  it("is sent the way of the octant a press falls in", () => {
    const p = play();
    // Two right and two down of the ball: south-east.
    expect(p.at(4, 3, LEFT_BUTTON)).toEqual(slide(13));
    // Two right and one up is nearer north-east than east.
    expect(p.at(4, 0, LEFT_BUTTON)).toEqual(slide(3));
    // To its left, where the wall is.
    expect(p.at(0, 1, LEFT_BUTTON)).toBeNull();
    expect(p.ui.aim).toBeNull();
  });

  it("is aimed by a drag from the token, and let go sends it", () => {
    const p = play();
    expect(p.at(2, 1, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(p.ui.aim?.of.octant).toBe(-1);
    // Still on the token: no way is aimed, so nothing to repaint.
    expect(p.at(2, 1, LEFT_DRAG)).toBeNull();
    expect(p.at(4, 1, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(p.ui.aim?.of.octant).toBe(2);
    expect(p.at(4, 1, LEFT_DRAG)).toBeNull();
    expect(p.at(4, 1, LEFT_RELEASE)).toEqual(slide(8));
    expect(p.ui.aim).toBeNull();
  });

  it("is called off by letting go on the token, or aimed at a wall", () => {
    const p = play();
    p.at(2, 1, LEFT_BUTTON);
    p.at(4, 1, LEFT_DRAG);
    expect(p.at(2, 1, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(p.ui.aim?.of.octant).toBe(-1);
    expect(p.at(2, 1, LEFT_RELEASE)).toBe(UI_UPDATE);
    expect(p.ui.aim).toBeNull();

    p.at(2, 1, LEFT_BUTTON);
    expect(p.at(0, 1, LEFT_DRAG)).toBeNull();
    expect(p.ui.aim?.of.octant).toBe(-1);
    expect(p.at(0, 1, LEFT_RELEASE)).toBe(UI_UPDATE);
  });

  it("is no aim once a move, Undo or Redo changes the board", () => {
    const p = play();
    p.at(2, 1, LEFT_BUTTON);
    // What the midend does when the board is replaced.
    cancelDrags(p.ui);
    expect(liveDrag(p.ui.aim)).toBeNull();
    // A drag with no press before it aims nothing.
    expect(p.at(4, 1, LEFT_DRAG)).toBeNull();
    expect(p.at(4, 1, LEFT_RELEASE)).toBeNull();
  });

  it("is made by the drag a hint draws: from the token to its neighbor", () => {
    // The hint's drag is the token's middle to the middle of the neighbor
    // the move names (`hint.ts`), which lies in the octant it is aimed.
    for (const [x, y, n] of [
      [3, 1, 8],
      [3, 0, 3],
      [2, 0, 2],
      [3, 2, 13],
    ]) {
      const q = play();
      q.at(2, 1, LEFT_BUTTON);
      q.at(x, y, LEFT_DRAG);
      expect(q.at(x, y, LEFT_RELEASE)).toEqual(slide(n));
    }
  });
});

describe("the keys alone, beside a tap", () => {
  // The walking fixture: the keys step its man, and push a crate he steps
  // into, and a press walks.
  const walker = positionParts("walking", walking);
  const at = (x: number, y: number) => middle(x, y);
  const play = (rows: readonly string[] = ["ssssss", "usBssw", "ssssss", "ssssss"]) => {
    const s = walker.newState(walker.decodeParams("6x4"), rows.join(""));
    const ui = walker.newUi(s);
    const ds = walker.newDrawState(s, TS);
    return {
      s,
      ui,
      at: (p: { x: number; y: number }, button: number) =>
        walker.interpretMove(s, ui, ds, p, button),
      key: (button: number) => walker.interpretMove(s, ui, ds, { x: 0, y: 0 }, button),
    };
  };

  it("steps the man, and pushes what it steps into", () => {
    const p = play(["ssssss", "suBssw", "ssssss", "ssssss"]);
    expect(p.key(CURSOR_DOWN)).toMatchObject({ move: "step", b: 7, t: 13 });
    expect(p.key(CURSOR_RIGHT)).toMatchObject({ move: "push", s: 7, o: 8, t: 9 });
    expect(p.key(CURSOR_LEFT)).toMatchObject({ move: "step", b: 7, t: 6 });
    // The pad's three, south-east, steps diagonally past an open corner.
    expect(p.key("3".charCodeAt(0))).toMatchObject({ move: "step", b: 7, t: 14 });
  });

  it("makes nothing where neither move is legal", () => {
    // The crate against the wall cannot go, nor can the man step into it.
    const p = play(["ssssss", "sssuBw", "ssssss", "ssssss"]);
    expect(p.key(CURSOR_RIGHT)).toBeNull();
    // A diagonal never pushes.
    const q = play(["ssssss", "suwsss", "ssBsss", "ssssss"]);
    expect(q.key("3".charCodeAt(0))).toBeNull();
  });

  it("pushes from where the man is, where crates leave him no step", () => {
    const p = play(["uBssss", "BBssss", "ssssss", "ssssss"]);
    expect(p.key(CURSOR_RIGHT)).toMatchObject({ move: "push", s: 0, o: 1, t: 2 });
    expect(p.key(CURSOR_DOWN)).toMatchObject({ move: "push", s: 0, o: 6, t: 12 });
  });

  it("is acted on at the man", () => {
    const p = play();
    expect(walker.input.keysActAt?.(p.s, p.ui, { tileSize: TS } as never)).toEqual(
      at(0, 1),
    );
  });

  it("leave a press to the tap", () => {
    const p = play();
    expect(p.at(at(4, 2), LEFT_BUTTON)).toMatchObject({ move: "walk", t: 16 });
  });
});

describe("the octant of an offset", () => {
  it("is the compass, clockwise from north, with a diagonal wide as a side", () => {
    OCTANTS.forEach(({ x, y }, octant) => {
      expect(octantOf(x, y)).toBe(octant);
      expect(octantOf(5 * x, 5 * y)).toBe(octant);
    });
    // Two across and one up is nearer north-east than east; the ratio that
    // splits them is the tangent of 22.5 degrees.
    expect(octantOf(2, -1)).toBe(1);
    expect(octantOf(5, -1)).toBe(2);
  });
});
