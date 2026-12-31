/**
 * **A move that leaves the board as it was is no step of the history**, and an
 * input that changed what the `Ui` shows is a UI-only change whatever the game
 * answered: the two things `Midend.interpret` does with an answer it does not
 * take at its word. The sweep over the real games is `input-answers.test.ts`.
 */

import { describe, expect, it } from "vitest";
import "../generated/games.ts";
import { UI_UPDATE } from "../engine/contract/game.ts";
import type { Point } from "../engine/contract/types.ts";
import { click, drag } from "../engine/input/hint-gesture.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  newCursor,
} from "../engine/input/pointer.ts";
import {
  interpretTargetVerbs,
  squareGrid,
  type TargetVerbs,
} from "../engine/input/target-verb.ts";
import { Midend } from "../engine/midend/midend.ts";
import { getTsGame } from "../engine/midend/registry.ts";
import { driveMidend } from "../engine/testing/drive-midend.ts";
import {
  type FakeDrawState,
  type FakeMove,
  type FakeState,
  fakeGame,
  NOTHING_AT_HAND,
} from "../engine/testing/fake-game.ts";

/** The fake's moves, and one that builds a new state holding the same count. */
type Move = FakeMove | "same";
type Ui = { cursor: ReturnType<typeof newCursor>; held: boolean; settled: number };

/** The `Ui` of the board dealt last, which the midend holds and hands out to
 * the game alone. */
let lastUi: Ui | null = null;
function dealt(): Ui {
  if (lastUi === null) throw new Error("no board was dealt");
  return lastUi;
}

/** Squares of a row: an odd square's verb counts one, an even square's makes
 * the move that changes nothing. Up makes that move too, after marking the
 * `Ui`; Left marks the `Ui` and answers that nothing happened; Down answers
 * that after moving the cursor, shown or not; Right answers it with the `Ui`
 * untouched. */
function game() {
  const verbs: TargetVerbs<FakeState, Ui, FakeDrawState, Point, Move> = {
    geometry: squareGrid({ size: () => ({ w: 20, h: 1 }), border: () => 0 }),
    primary: { does: "count it", apply: (_s, t) => (t.x % 2 === 1 ? "inc" : "same") },
    sweep: { holds: () => 0 },
  };
  const g = {
    ...fakeGame,
    newUi: (): Ui => {
      lastUi = { cursor: newCursor(), held: false, settled: 0 };
      return lastUi;
    },
    atHand: (_s: FakeState, { cursor }: Ui) => ({ ...NOTHING_AT_HAND, cursor }),
    changedState: (ui: Ui) => {
      ui.held = false;
      ui.settled++;
    },
    interpretMove: (
      s: FakeState,
      ui: Ui,
      ds: FakeDrawState,
      p: Point,
      button: number,
    ) => {
      if (button === CURSOR_UP) {
        ui.held = true;
        return "same";
      }
      if (button === CURSOR_LEFT) {
        ui.held = !ui.held;
        return null;
      }
      if (button === CURSOR_RIGHT) return null;
      if (button === CURSOR_DOWN) {
        ui.cursor.x++;
        return null;
      }
      return interpretTargetVerbs(verbs, s, ui, ds, p, button);
    },
    executeMove: (s: FakeState, m: Move) =>
      m === "same" ? { ...s } : fakeGame.executeMove(s, m),
    hint: {
      ...fakeGame.hint,
      keepTrack: (m: Move) => (m === "inc" ? "completed" : "off"),
      play: { gesture: () => [click({ x: 15, y: 5 })] },
    },
  };
  return g as unknown as typeof fakeGame;
}

const at = (square: number) => square * 10 + 5;

function play() {
  const d = driveMidend(game());
  d.midend.newGame();
  const state = () => {
    const n = d.last("game-state-change");
    if (n === null) throw new Error("the midend sent no state change");
    return n;
  };
  const tap = (square: number) => {
    d.midend.processInput(at(square), 5, LEFT_BUTTON);
    d.midend.processInput(at(square), 5, LEFT_RELEASE);
  };
  return { ...d, m: d.midend, state, tap };
}

describe("a move that leaves the board as it was", () => {
  it("is claimed and painted, and is no step of the history", () => {
    const h = play();
    const painted = h.redraws();
    expect(h.m.processInput(0, 0, CURSOR_UP)).toBe(true);
    expect(h.state()).toMatchObject({ currentMove: 0, totalMoves: 0, canUndo: false });
    expect(h.redraws()).toBeGreaterThan(painted);
    expect(h.timerActive()).toBe(false);
  });

  it("settles the Ui as a move does", () => {
    const h = play();
    const ui = dealt();
    const settled = ui.settled;
    // `changedState` runs once, and puts down what the input picked up.
    h.m.processInput(0, 0, CURSOR_UP);
    expect(ui).toMatchObject({ held: false, settled: settled + 1 });
  });

  it("keeps the moves ahead of it for Redo", () => {
    const h = play();
    h.tap(1);
    h.m.undo();
    h.m.processInput(0, 0, CURSOR_UP);
    expect(h.state()).toMatchObject({ currentMove: 0, totalMoves: 1, canRedo: true });
    h.m.redo();
    expect(h.m.formatAsText()).toBe("count=1");
  });

  it("leaves a drag's other marks one step of Undo", () => {
    const h = play();
    h.tap(1);
    // Squares 3 and 5 count; 4, between them, makes the move that is dropped.
    h.m.processInput(at(3), 5, LEFT_BUTTON);
    h.m.processInput(at(5), 5, LEFT_DRAG);
    h.m.processInput(at(5), 5, LEFT_RELEASE);
    expect(h.m.formatAsText()).toBe("count=3");
    expect(h.state()).toMatchObject({ currentMove: 3 });
    h.m.undo();
    expect(h.m.formatAsText()).toBe("count=1");
    h.m.redo();
    expect(h.m.formatAsText()).toBe("count=3");
  });

  it("does not join a drag whose first mark was dropped to the move before it", () => {
    const h = play();
    h.tap(1);
    // The press on 2 is dropped, so 3 is the drag's first step and 5 joins it.
    h.m.processInput(at(2), 5, LEFT_BUTTON);
    h.m.processInput(at(5), 5, LEFT_DRAG);
    h.m.processInput(at(5), 5, LEFT_RELEASE);
    expect(h.m.formatAsText()).toBe("count=3");
    h.m.undo();
    expect(h.m.formatAsText()).toBe("count=1");
    h.m.undo();
    expect(h.m.formatAsText()).toBe("count=0");
  });

  it("leaves a hint on display, where a move off its step puts it away", () => {
    const h = play();
    expect(h.m.hint()).toBeNull();
    const shown = h.last("status-bar-change");
    h.m.processInput(0, 0, CURSOR_UP);
    expect(h.last("status-bar-change")).toEqual(shown);
  });

  it("never completes a hint's step, so a hint that asks for one is thrown", () => {
    const base = game();
    const g = {
      ...base,
      hint: { ...base.hint, play: { gesture: () => [click({ x: 5, y: 5 })] } },
    };
    const m = new Midend(g as unknown as typeof fakeGame);
    m.newGame();
    expect(() => m.executeHint()).toThrow(/does not complete its step/);
  });

  it("is recorded as written when a harness replays it", () => {
    const h = play();
    h.m.playMoves(["same" as FakeMove, "inc"]);
    expect(h.state()).toMatchObject({ currentMove: 2, totalMoves: 2 });
  });
});

describe("an input answered as nothing happened", () => {
  it("is claimed and announced when the game changed what the Ui shows", () => {
    const h = play();
    const painted = h.redraws();
    const notes = h.notes.length;
    expect(h.m.processInput(0, 0, CURSOR_LEFT)).toBe(true);
    expect(h.redraws()).toBeGreaterThan(painted);
    expect(h.notes.length).toBeGreaterThan(notes);
    expect(h.state()).toMatchObject({ currentMove: 0, totalMoves: 0 });
  });

  it("is painted and not claimed when only a hidden part of the Ui moved", () => {
    const h = play();
    const painted = h.redraws();
    const notes = h.notes.length;
    expect(dealt().cursor.visible).toBe(false);
    expect(h.m.processInput(0, 0, CURSOR_DOWN)).toBe(false);
    expect(dealt().cursor.x).toBe(1);
    expect(h.redraws()).toBe(painted + 1);
    // A repaint and nothing more: no transition is announced.
    expect(h.notes.length).toBe(notes);
  });

  it("is claimed when a part of the Ui that shows moved", () => {
    const h = play();
    dealt().cursor.visible = true;
    expect(h.m.processInput(0, 0, CURSOR_DOWN)).toBe(true);
  });

  it("asks for no repaint when the Ui is as it was", () => {
    const h = play();
    const painted = h.redraws();
    expect(h.m.processInput(0, 0, CURSOR_RIGHT)).toBe(false);
    expect(h.redraws()).toBe(painted);
  });

  it("has its drag played by a hint, as the view tracks a press it claimed", () => {
    // The press picks up and answers nothing; only a drag that follows counts.
    const base = game();
    const g = {
      ...base,
      hint: {
        ...base.hint,
        play: { gesture: () => [drag({ x: 5, y: 5 }, { x: 15, y: 5 })] },
      },
      interpretMove: (
        _s: FakeState,
        ui: Ui,
        _ds: FakeDrawState,
        _p: Point,
        b: number,
      ) => {
        if (b === LEFT_BUTTON) ui.held = true;
        return b === LEFT_DRAG && ui.held ? "inc" : null;
      },
    };
    const m = new Midend(g as unknown as typeof fakeGame);
    m.newGame();
    expect(m.executeHint()).toBeNull();
    expect(m.formatAsText()).toBe("count=1");
  });

  it("is told from an input the game answered as a change of Ui", () => {
    const g = { ...game(), interpretMove: () => UI_UPDATE };
    const d = driveMidend(g as unknown as typeof fakeGame);
    d.midend.newGame();
    expect(d.midend.processInput(0, 0, CURSOR_UP)).toBe(true);
  });
});

describe("a save that holds a move that changed nothing", () => {
  /** As written by a build before the midend kept such a move out: Loopy, two
   * edits of edge 0, the first setting an undecided edge to undecided. */
  const SAVE =
    '{"v":3,"puzzleId":"loopy","params":"10x10t0de","desc":"3c1b21b312b11e2a3a32a3b212d22d3a222a32b02a230a2b0a3b2b10b1h31123a22e","moves":[{"set":[0,0]},{"set":[0,1]}],"pos":2,"timerElapsed":0,"cheated":false}';

  it("loads to the same board, with each move where the save has it", () => {
    const loopy = getTsGame("loopy");
    if (!loopy) throw new Error("Loopy is not registered");
    const d = driveMidend(loopy);
    expect(d.midend.loadGame(new TextEncoder().encode(SAVE))).toBeNull();
    expect(d.last("game-state-change")).toMatchObject({
      currentMove: 2,
      totalMoves: 2,
    });
    // The save is from before a save held the position, which is written now.
    const { position, ...saved } = JSON.parse(
      new TextDecoder().decode(d.midend.saveGame()),
    );
    expect(saved).toEqual(JSON.parse(SAVE));
    expect(position).toBeDefined();
    const played = d.midend.formatAsText();
    d.midend.undo();
    expect(d.midend.formatAsText()).not.toBe(played);
    expect(d.last("game-state-change")).toMatchObject({ currentMove: 1 });
  });
});
