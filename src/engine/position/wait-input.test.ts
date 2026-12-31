/**
 * Marking that one path waits on another, by drag, by two presses and by
 * keyboard, and pulling a path on the release, on the `departing` fixture.
 */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import { DRAFT_HINT, UI_UPDATE } from "../contract/game.ts";
import {
  BACKSPACE,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  cancelDrags,
  ESCAPE,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
} from "../input/pointer.ts";
import { controlsMarkdown } from "../input/target-verb.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import type { PositionMove } from "./board.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";
import { WAITS } from "./wait-input.ts";
import type { Wait } from "./waits.ts";

const game = positionParts("departing", departing);
const TS = game.preferredTileSize;

/** Train 1 waits on 2, over an empty row: `1 1 2 2`, `. . . .`. */
const DESC = "rRrR4";
const PARAMS = "4x2";

const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** The board after `moves`, untouched, and what a player does on it. */
function play(...moves: PositionMove<departing.Move>[]) {
  const s = moves.reduce(
    game.executeMove,
    game.newState(game.decodeParams(PARAMS), DESC),
  );
  const ui = game.newUi(s);
  const ds = game.newDrawState(s, TS);
  const at = (x: number, y: number, button: number) =>
    game.interpretMove(s, ui, ds, middle(x, y), button);
  return {
    s,
    ui,
    at,
    key: (button: number) => game.interpretMove(s, ui, ds, { x: 0, y: 0 }, button),
    rightClick(x: number, y: number) {
      expect(at(x, y, RIGHT_BUTTON)).toBe(UI_UPDATE);
      return at(x, y, RIGHT_RELEASE);
    },
  };
}

const FIRST_ON_SECOND = { wait: 1, on: 2 };
const mark = (wait: number, on: number): Wait => ({ wait, on });

describe("a left press on a path", () => {
  it("pulls it on the release, and not before", () => {
    const { at, ui } = play();
    expect(at(2, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    // Anywhere on the path it began on is still the click.
    expect(at(3, 0, LEFT_DRAG)).toBeNull();
    expect(at(3, 0, LEFT_RELEASE)).toEqual({ move: "send", a: 3 });
    expect(WAITS.of(ui).pressed).toBeNull();
  });

  it("makes the other move on the release, where it is blocked", () => {
    const { at } = play();
    expect(at(0, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(at(0, 0, LEFT_RELEASE)).toEqual({ move: "collide", a: 1 });
  });

  it.each([
    ["an empty cell", 0, 1],
    ["no cell", -1, 0],
  ])("makes no move where the drag is let go on %s", (_, x, y) => {
    const { at, ui } = play();
    at(0, 0, LEFT_BUTTON);
    expect(at(x, y, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).pressed).toBeNull();
    expect(at(x, y, LEFT_RELEASE)).toBeNull();
    // Nor does a release that came with no drag.
    at(0, 0, LEFT_BUTTON);
    expect(at(x, y, LEFT_RELEASE)).toBe(UI_UPDATE);
  });

  it("makes no move where the drag comes back to its own path", () => {
    const { at } = play();
    at(2, 0, LEFT_BUTTON);
    expect(at(2, 1, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(at(2, 0, LEFT_DRAG)).toBeNull();
    expect(at(2, 0, LEFT_RELEASE)).toBeNull();
  });

  // A drag that means nothing is the view's, which pans a zoomed board by it.
  it("makes no mark where it is dragged onto another path", () => {
    const { at, ui } = play();
    at(0, 0, LEFT_BUTTON);
    expect(at(2, 0, LEFT_DRAG)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).pressed).toBeNull();
    expect(at(3, 0, LEFT_RELEASE)).toBeNull();
    expect(WAITS.of(ui).picked ?? null).toBeNull();
  });
});

describe("a press on an empty cell", () => {
  it("begins nothing", () => {
    const { at, ui } = play();
    expect(at(0, 1, LEFT_BUTTON)).toBeNull();
    expect(at(0, 0, LEFT_DRAG)).toBeNull();
    expect(at(0, 0, LEFT_RELEASE)).toBeNull();
    expect(at(0, 1, RIGHT_BUTTON)).toBeNull();
    expect(WAITS.of(ui).picked ?? null).toBeNull();
  });
});

describe("a mark between two paths is made", () => {
  // A touch held before it moves is the right button's drag.
  it("by a drag of the right button", () => {
    const { at, ui } = play();
    at(0, 0, RIGHT_BUTTON);
    expect(at(2, 0, RIGHT_DRAG)).toBe(UI_UPDATE);
    expect(at(3, 0, RIGHT_RELEASE)).toEqual(FIRST_ON_SECOND);
    expect(WAITS.of(ui).picked ?? null).toBeNull();
  });

  it("by a drag of the right button that shows it before the release", () => {
    const move = RIGHT_DRAG;
    const { at, ui } = play();
    at(0, 0, RIGHT_BUTTON);
    expect(at(1, 1, move)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).pressed?.of.aim).toBeNull();
    expect(at(2, 0, move)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).pressed?.of.aim).toBe(2);
    // Over the same path again, nothing new to draw.
    expect(at(3, 0, move)).toBeNull();
    expect(at(1, 0, move)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).pressed?.of.aim).toBeNull();
  });

  it("by a right click on each", () => {
    const { rightClick, ui } = play();
    expect(rightClick(1, 0)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).picked).toBe(1);
    expect(rightClick(2, 0)).toEqual(FIRST_ON_SECOND);
  });

  it("by Space on each", () => {
    const { key } = play();
    // The first shows the cursor.
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    key(CURSOR_RIGHT);
    key(CURSOR_RIGHT);
    expect(key(CURSOR_SELECT2)).toEqual(FIRST_ON_SECOND);
    expect(key(CURSOR_SELECT)).toEqual({ move: "send", a: 3 });
  });
});

describe("the path picked for a mark", () => {
  it("is called off by the same path again", () => {
    const { rightClick, ui } = play();
    rightClick(0, 0);
    expect(rightClick(1, 0)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).picked).toBeNull();
  });

  it.each([
    ["Escape", ESCAPE],
    ["Backspace", BACKSPACE],
  ])("is called off by %s, which is declined with none picked", (_, cancel) => {
    const { rightClick, key, ui } = play();
    expect(key(cancel)).toBeNull();
    rightClick(0, 0);
    expect(key(cancel)).toBe(UI_UPDATE);
    expect(WAITS.of(ui).picked).toBeNull();
    expect(key(cancel)).toBeNull();
  });

  it("stays through a press that is canceled, as a pan's is, and a press on an empty cell", () => {
    const { midend, send, canUndo } = playing();
    send(0, 0, RIGHT_BUTTON);
    send(0, 0, RIGHT_RELEASE);
    send(2, 0, LEFT_BUTTON);
    send(0, 1, LEFT_DRAG);
    expect(midend.cancelPress()).toBe(true);
    send(0, 1, RIGHT_BUTTON);
    send(0, 1, RIGHT_RELEASE);
    expect(canUndo()).toBe(false);
    // With nothing picked, this would only pick.
    send(2, 0, RIGHT_BUTTON);
    send(2, 0, RIGHT_RELEASE);
    expect(canUndo()).toBe(true);
  });

  it("goes with any change of the board, and so does the press", () => {
    const { rightClick, at, ui } = play();
    rightClick(0, 0);
    at(2, 0, LEFT_BUTTON);
    // What the midend does when the board is replaced.
    cancelDrags(ui);
    game.changedState?.(ui, play().s, play().s);
    expect(WAITS.of(ui).picked).toBeNull();
    expect(at(2, 0, LEFT_RELEASE)).toBeNull();
  });
});

describe("a pull of a path with marks", () => {
  /** Train 1 waits on 2, which waits on 3, over an empty row: `1 1 2 2 3 3`. */
  const ROW = "6x2:rRrRrR6";

  /** A midend on the row with `marks` made, by right clicks, and a click on
   * the cell at `x`. */
  function pulled(x: number, ...marks: Wait[]) {
    const { send, last, midend } = playing(ROW);
    const rightClick = (path: number) => {
      send(2 * path - 1, 0, RIGHT_BUTTON);
      send(2 * path - 1, 0, RIGHT_RELEASE);
    };
    for (const m of marks) {
      rightClick(m.wait);
      rightClick(m.on);
    }
    send(x, 0, LEFT_BUTTON);
    send(x, 0, LEFT_RELEASE);
    const now = () => last("game-state-change");
    return { midend, now };
  }

  it("takes out its chain in order, as one move", () => {
    const s = [mark(1, 2), mark(2, 3)].reduce(
      game.executeMove,
      game.newState(game.decodeParams("6x2"), "rRrRrR6"),
    );
    const ui = game.newUi(s);
    const ds = game.newDrawState(s, TS);
    game.interpretMove(s, ui, ds, middle(2, 0), LEFT_BUTTON);
    expect(game.interpretMove(s, ui, ds, middle(2, 0), LEFT_RELEASE)).toEqual({
      line: [
        { move: "send", a: 5 },
        { move: "send", a: 3 },
        { move: "send", a: 1 },
      ],
    });
  });

  it("is one step of Undo", () => {
    const { midend, now } = pulled(2, mark(1, 2), mark(2, 3));
    expect(now()).toMatchObject({ status: "solved", currentMove: 3 });
    midend.undo();
    expect(now()).toMatchObject({ status: "ongoing", currentMove: 2 });
  });

  it("stops where a path snags, and the whole pull is undone", () => {
    // 1 does not wait on 3 alone: 2 is on its way out.
    const { midend, now } = pulled(0, mark(1, 3));
    expect(now()).toMatchObject({ status: "lost", currentMove: 2 });
    midend.undo();
    expect(now()).toMatchObject({ status: "ongoing", currentMove: 1 });
  });
});

it("takes no mark and no pull on a lost board", () => {
  const { at, key } = play({ move: "collide", a: 1 });
  for (const button of [LEFT_BUTTON, RIGHT_BUTTON]) expect(at(0, 0, button)).toBeNull();
  key(CURSOR_SELECT2);
  expect(key(CURSOR_SELECT2)).toBeNull();
});

it("leaves the right button its own meaning, only where there are marks", () => {
  expect(game.input.ignoresSecondaryButton).toBeUndefined();
  const { waits: _, ...rest } = departing.play;
  const unmarked = positionParts("unmarked", {
    ...departing,
    play: { ...rest, noMistakes: "None can be." },
  });
  expect(unmarked.input.ignoresSecondaryButton).toBe(true);
  expect(unmarked.targetVerbs?.secondary).toBeUndefined();
});

it("says how to mark, in the description's word for a path", () => {
  const { targetVerbs } = game;
  if (targetVerbs === undefined) throw new Error("no verbs");
  expect(controlsMarkdown(targetVerbs).split("\n")[0]).toBe(
    "Click a square to send its train. Right-click it to pick its train, and " +
      "then another to mark that the first train waits on the second, or to " +
      "take that mark off; the first again calls it off. Or drag with the " +
      "right button from the first train to the second.",
  );
});

/** A midend on the board, and a pointer at a cell of it. */
function playing(id = `${PARAMS}:${DESC}`) {
  const { solve } = game;
  if (solve === undefined) throw new Error("no Solve");
  const { midend, last } = driveMidend({
    ...game,
    solve,
    deal: { finishesByDeduction: () => true },
    newDesc: () => ({ desc: DESC }),
    hint: DRAFT_HINT,
  });
  expect(midend.newGameFromId(id)).toBeNull();
  midend.size(midend.preferredSize());
  return {
    midend,
    last,
    canUndo: () => last("game-state-change")?.canUndo,
    send(x: number, y: number, button: number) {
      const p = middle(x, y);
      return midend.processInput(p.x, p.y, button);
    },
  };
}
