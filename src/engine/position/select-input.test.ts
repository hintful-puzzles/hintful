/**
 * A press that selects first and a second that makes the move, by mouse,
 * keys and the midend, the other button letting go, the cursor wrapping and
 * the status bar's selection, on the `scoring` fixture; and the hint's two
 * presses, on `toggling` made to select.
 */

import { describe, expect, it } from "vitest";
import * as scoring from "../../generated/engine/testing/fixtures/scoring/scoring.compiled.ts";
import * as toggling from "../../generated/engine/testing/fixtures/toggling/toggling.compiled.ts";
import { DRAFT_HINT, UI_UPDATE } from "../contract/game.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  LEFT_BUTTON,
  RIGHT_BUTTON,
} from "../input/pointer.ts";
import { controlsMarkdown } from "../input/target-verb.ts";
import { opened, seeded } from "../testing/dealt.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { statusAt } from "../testing/status-at.ts";
import { positionGame, positionParts } from "./game.ts";
import { SELECT } from "./input.ts";
import { border } from "./render.ts";

const game = positionParts("scoring", scoring);
const TS = game.preferredTileSize;

/** `1 2 1` over `1 3 2`: three squares of color 1, which score (3-1)² under
 * (n-1)², two of color 2, and one of color 3, which no move takes. */
const PARAMS = "3x2c3s1";
const DESC = "1,2,1,1,3,2";
const TAKE_ONES = { move: "take", s: 0 };

const middle = (x: number, y: number) => ({
  x: border(TS) + x * TS + TS / 2,
  y: border(TS) + y * TS + TS / 2,
});

/** The board, and what a player does on it. */
function play() {
  const { s, ui, press, key } = opened(game, PARAMS, DESC, TS);
  return {
    s,
    ui,
    at: (x: number, y: number, button: number) => press(middle(x, y), button),
    key,
    bar: () => statusAt(game, s, ui),
  };
}

describe("a press that selects", () => {
  it("selects the view's cells, and a second press on any of them makes the move", () => {
    const { at, ui, bar } = play();
    expect(at(2, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected).toEqual({ at: 2, cells: [0, 2, 3] });
    expect(bar()).toBe("Moves: 0   Score: 0   Selected: 3 (4)");
    expect(at(0, 1, LEFT_BUTTON)).toEqual(TAKE_ONES);
    expect(SELECT.of(ui).selected).toBeNull();
    expect(bar()).toBe("Moves: 0   Score: 0");
  });

  it("selects another group in place of the first", () => {
    const { at, ui, bar } = play();
    at(0, 0, LEFT_BUTTON);
    expect(at(1, 0, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected?.cells).toEqual([1, 5]);
    expect(bar()).toBe("Moves: 0   Score: 0   Selected: 2 (1)");
  });

  it("selects nothing where no move is, and lets go of a selection there", () => {
    const { at, ui } = play();
    expect(at(1, 1, LEFT_BUTTON)).toBeNull();
    at(0, 0, LEFT_BUTTON);
    expect(at(1, 1, LEFT_BUTTON)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected).toBeNull();
  });

  it("is let go by the other button, which elsewhere selects", () => {
    const { at, ui } = play();
    expect(at(0, 0, RIGHT_BUTTON)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected?.cells).toEqual([0, 2, 3]);
    expect(at(2, 0, RIGHT_BUTTON)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected).toBeNull();
    expect(at(1, 1, RIGHT_BUTTON)).toBeNull();
  });

  it("selects, takes and lets go by the keys, the cursor wrapping round", () => {
    const { key, ui } = play();
    // The first key shows the cursor.
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected?.cells).toEqual([0, 2, 3]);
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected).toBeNull();
    // Left of the first column is the last, and above the top row the bottom.
    expect(key(CURSOR_LEFT)).toBe(UI_UPDATE);
    expect(key(CURSOR_UP)).toBe(UI_UPDATE);
    expect(ui.cursor).toMatchObject({ x: 2, y: 1 });
    expect(key(CURSOR_SELECT2)).toBe(UI_UPDATE);
    expect(SELECT.of(ui).selected?.cells).toEqual([1, 5]);
    expect(key(CURSOR_DOWN)).toBe(UI_UPDATE);
    expect(ui.cursor).toMatchObject({ x: 2, y: 0 });
    expect(key(CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(key(CURSOR_SELECT)).toEqual(TAKE_ONES);
  });

  it("is let go by any change of the board", () => {
    const { at, s, ui } = play();
    at(0, 0, LEFT_BUTTON);
    game.changedState?.(ui, s, s);
    expect(SELECT.of(ui).selected).toBeNull();
  });

  it("leaves the other button its own meaning, and says both", () => {
    expect(game.input.ignoresSecondaryButton).toBeUndefined();
    const { targetVerbs } = game;
    if (targetVerbs === undefined) throw new Error("no verbs");
    expect(controlsMarkdown(targetVerbs).split("\n")[0]).toBe(
      "Click a square to highlight the squares that go with it, or take them " +
        "once they are highlighted. Right-click it to highlight them, or let " +
        "go of them once they are highlighted.",
    );
  });
});

it("is let go by a move, by Undo and by Redo, played through the midend", () => {
  const { midend, last } = driveMidend({
    ...game,
    deal: { finishesByDeduction: () => true },
    newDesc: () => ({ desc: DESC }),
    solve: () => ({ ok: false, error: NO_SOLUTION }),
    hint: DRAFT_HINT,
  });
  expect(midend.newGameFromId(`${PARAMS}:${DESC}`)).toBeNull();
  midend.size(midend.preferredSize());
  const send = (x: number, y: number, button: number) => {
    const p = middle(x, y);
    midend.processInput(p.x, p.y, button);
  };
  const bar = () => last("status-bar-change")?.statusBarText;
  send(0, 0, LEFT_BUTTON);
  expect(bar()).toBe("Moves: 0   Score: 0   Selected: 3 (4)");
  send(0, 0, LEFT_BUTTON);
  expect(bar()).toBe("Moves: 1   Score: 4");
  send(1, 0, LEFT_BUTTON);
  expect(bar()).toBe("Moves: 1   Score: 4   Selected: 2 (1)");
  midend.undo();
  expect(bar()).toBe("Moves: 0   Score: 0");
  send(1, 0, LEFT_BUTTON);
  midend.redo();
  expect(bar()).toBe("Moves: 1   Score: 4");
});

describe("the hint's presses, where a press selects", () => {
  const selecting = positionGame("toggling", {
    ...toggling,
    play: { ...toggling.play, gesture: { ...toggling.play.gesture, selects: "set" } },
    selection: (
      _p: unknown,
      _sp: unknown,
      _dealt: unknown,
      _variations: unknown,
      s: number,
    ) => [s],
  });
  const p = selecting.decodeParams("3x3a");
  const s = seeded(selecting, p, "selecting").state;
  const ds = selecting.newDrawState(s, TS);
  const move = { move: "press", c: 4 } as const;

  /** What the hint's presses make, from `ui` as it is. */
  const pressed = (ui: ReturnType<typeof selecting.newUi>) => {
    const { gesture } = selecting.hint.play;
    if (gesture === undefined) throw new Error("no gesture");
    const clicks = gesture(s, ui, ds, move, { move, rung: "planned", explanation: "" });
    const made = clicks.map((c) => {
      if (c.kind !== "click") throw new Error("a press is a click");
      return selecting.interpretMove(s, ui, ds, c.at, LEFT_BUTTON);
    });
    return { count: clicks.length, made: made.at(-1) };
  };

  it("are two, the first selecting, where its cells are not selected", () => {
    expect(pressed(selecting.newUi(s))).toEqual({ count: 2, made: move });
  });

  it("are one where they are", () => {
    const ui = selecting.newUi(s);
    SELECT.of(ui).selected = { at: 4, cells: [4] };
    expect(pressed(ui)).toEqual({ count: 1, made: move });
  });
});
