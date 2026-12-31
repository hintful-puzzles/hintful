/**
 * How a board of turned pieces (`play.turns`) is played, on the `turning`
 * fixture: the taps and keys that turn and lock a square, notes mode's sides
 * and locks, Source and Jumble, scrolling a wrapping board, the status line,
 * the view's save and the hint's gestures.
 */

import { describe, expect, it } from "vitest";
import * as turning from "../../../generated/engine/testing/fixtures/turning/turning.compiled.ts";
import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import type { PointerAction } from "../../input/hint-gesture.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_CTRL,
  MOD_SHFT,
  PENCIL_MODE_BUTTON,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { preferredDrawState } from "../../testing/preferred-draw-state.ts";
import { statusAt } from "../../testing/status-at.ts";
import { expectDragRepeatsThePress } from "../../testing/sweep-probe.ts";
import { spaceOf } from "../board.ts";
import type { Edit } from "../edit.ts";
import { fillGame } from "../game.ts";
import type { FillMove } from "../notes.ts";
import { notesModeOf } from "../play.ts";
import { turningInput } from "./input.ts";
import { NO_WIRE, turnedOf, WIRE } from "./turning.ts";
import { turnedView, turningUi } from "./ui.ts";

const game = fillGame("turning", turning);
const TS = 32;
const fresh = (wrap = 0) =>
  game.newState({ w: 3, h: 3, diff: 0, sizes: { wrap } }, "8d41f4174");
const ds = preferredDrawState(game, fresh());
const input = turningInput(turning);

/** The point `fx`, `fy` of the way across square `c`, unscrolled. */
function at(c: number, fx = 0.5, fy = 0.5): Point {
  const p = input.targetVerbs.geometry.pointAt(
    fresh(),
    ds,
    { x: c % 3, y: Math.floor(c / 3) },
    game.newUi(fresh()),
  );
  return { x: p.x + Math.floor((fx - 0.5) * TS), y: p.y + Math.floor((fy - 0.5) * TS) };
}

type Board = ReturnType<typeof fresh>;
const press = (
  b: Board,
  ui: ReturnType<typeof game.newUi>,
  button: number,
  p = at(0),
) => game.interpretMove(b, ui, ds, p, button);
const played = (b: Board, move: unknown): Board =>
  move === null || move === UI_UPDATE ? b : game.executeMove(b, move as FillMove);
const inNotes = (b = fresh()) => {
  const ui = game.newUi(b);
  press(b, ui, PENCIL_MODE_BUTTON);
  return ui;
};
const side = (a: number, z: number) => spaceOf(turning, fresh()).edgeOf(a, z);

describe("a board of turned pieces, played", () => {
  it("turns a square either way by a tap, a long press or a key", () => {
    const b = fresh();
    expect(press(b, game.newUi(b), LEFT_BUTTON)).toEqual({ turn: [0, 1] });
    expect(press(b, game.newUi(b), RIGHT_BUTTON)).toEqual({ turn: [0, -1] });
    const ui = game.newUi(b);
    // The cursor starts on the source, the middle square.
    ui.cursor.visible = true;
    expect(press(b, ui, "f".charCodeAt(0))).toEqual({ turn: [4, 2] });
    expect(press(b, ui, "s".charCodeAt(0))).toEqual({ lock: [4, 1] });
    const locked = played(b, { lock: [0, 1] });
    expect(press(locked, game.newUi(locked), LEFT_BUTTON)).toBeNull();
  });

  it("notes a side and locks a middle in notes mode", () => {
    const b = fresh();
    const ui = inNotes();
    expect(press(b, ui, LEFT_BUTTON, at(0, 0.5, 0.9))).toEqual({
      set: [side(0, 3), WIRE],
    });
    expect(press(b, ui, RIGHT_BUTTON, at(0, 0.9, 0.5))).toEqual({
      set: [side(0, 1), NO_WIRE],
    });
    expect(press(b, ui, LEFT_BUTTON, at(0))).toEqual({ lock: [0, 1] });
    // The note a side holds is taken off by noting it again.
    const noted = played(b, { set: [side(0, 3), WIRE] });
    expect(press(noted, ui, LEFT_BUTTON, at(0, 0.5, 0.9))).toEqual({
      set: [side(0, 3), 0],
    });
    // Neither the grid's edge nor a dealt wall takes a note.
    expect(press(b, ui, LEFT_BUTTON, at(0, 0.1, 0.5))).toBeNull();
    const walled = game.newState(
      { w: 3, h: 3, diff: 0, sizes: { wrap: 0 } },
      "8hd41f4174",
    );
    expect(press(walled, ui, LEFT_BUTTON, at(0, 0.5, 0.9))).toBeNull();
  });

  it("notes a side from the keyboard by picking its two squares", () => {
    const b = fresh();
    const ui = inNotes();
    press(b, ui, CURSOR_SELECT);
    expect(press(b, ui, CURSOR_SELECT)).toBe(UI_UPDATE);
    expect(ui.notes?.pin).toBe(4);
    press(b, ui, CURSOR_DOWN);
    expect(press(b, ui, CURSOR_SELECT2)).toEqual({ set: [side(4, 7), NO_WIRE] });
    expect(ui.notes?.pin).toBeNull();
  });

  it("drags a note across like sides", () => {
    expectDragRepeatsThePress(game, "turning", input.noteVerbs, [PENCIL_MODE_BUTTON]);
    const b = fresh();
    const ui = inNotes();
    const move = press(b, ui, LEFT_BUTTON, at(0, 0.5, 0.9));
    expect(move).toEqual({ set: [side(0, 3), WIRE] });
    const next = press(played(b, move), ui, LEFT_DRAG, at(1, 0.5, 0.9));
    expect(next).toEqual({ set: [side(1, 4), WIRE] });
    press(b, ui, LEFT_RELEASE);
  });

  it("moves where the wires are lit from, by the Source key or Ctrl+arrow", () => {
    const b = fresh();
    const ui = game.newUi(b);
    press(b, ui, "c".charCodeAt(0));
    expect(statusAt(game, b, ui)).toMatch(/^Tap a square/);
    press(b, ui, LEFT_BUTTON, at(8));
    expect(turnedView(ui).source).toBe(8);
    expect(turningUi.of(ui).placingSource).toBe(false);
    press(b, ui, MOD_CTRL | CURSOR_LEFT);
    expect(turnedView(ui).source).toBe(7);
    expect(
      game.input.requestKeys?.({ w: 3, h: 3, diff: 0 }).map((k) => k.label),
    ).toEqual(["Source", "Jumble"]);
  });

  it("jumbles every square not locked", () => {
    const b = played(fresh(), { lock: [4, 1] });
    const ui = game.newUi(b);
    let jumbled = 0;
    for (let n = 0; n < 8; n++) {
      const move = press(b, ui, "j".charCodeAt(0)) as Edit;
      const squares = (move.turn ?? []).filter((_, i) => i % 2 === 0);
      expect(squares).not.toContain(4);
      jumbled += squares.length;
    }
    expect(jumbled).toBeGreaterThan(0);
  });

  it("scrolls a wrapping board, and no other", () => {
    const b = fresh(1);
    const ui = game.newUi(b);
    press(b, ui, MOD_SHFT | CURSOR_RIGHT);
    expect(turnedView(ui).origin).toEqual({ x: 1, y: 0 });
    press(b, ui, LEFT_BUTTON, { x: 1, y: 1 });
    press(b, ui, LEFT_DRAG, { x: 1 + TS, y: 1 });
    press(b, ui, LEFT_RELEASE, { x: 1 + TS, y: 1 });
    expect(turnedView(ui).origin).toEqual({ x: 0, y: 0 });
    // A press on a square turns it wherever it is scrolled to.
    press(b, ui, MOD_SHFT | CURSOR_RIGHT);
    expect(press(b, ui, LEFT_BUTTON)).toEqual({ turn: [1, 1] });
    const bounded = game.newUi(fresh());
    expect(press(fresh(), bounded, MOD_SHFT | CURSOR_RIGHT)).toBeNull();
    // Nor a wrapping one walled all along the edge its sides meet at.
    const sealed = game.newState(
      { w: 3, h: 3, diff: 0, sizes: { wrap: 1 } },
      "8d4v1f4v1h7h4vh",
    );
    expect(press(sealed, game.newUi(sealed), MOD_SHFT | CURSOR_RIGHT)).toBeNull();
  });

  it("counts the lit squares, and keeps the view in a save", () => {
    const b = fresh();
    const ui = game.newUi(b);
    expect(statusAt(game, b, ui)).toBe("Active: 8/9");
    expect(statusAt(game, played(b, { turn: [0, 1] }), ui)).toBe("");
    const wrapped = game.newUi(fresh(1));
    press(fresh(1), wrapped, MOD_SHFT | CURSOR_DOWN);
    press(fresh(1), wrapped, MOD_CTRL | CURSOR_DOWN);
    const saved = game.uiCodec?.encode(wrapped) as string;
    const loaded = game.newUi(fresh(1));
    game.uiCodec?.decode(loaded, saved, fresh(1));
    expect(turnedView(loaded)).toEqual(turnedView(wrapped));
  });

  it("shows the pointer's way to each hint move", () => {
    /** The board `actions` leave, pressed as a player would. */
    const perform = (
      b: Board,
      ui: ReturnType<typeof game.newUi>,
      actions: readonly PointerAction[],
    ) =>
      actions.reduce((now, a) => {
        if (a.kind === "key") return played(now, press(now, ui, a.code));
        if (a.kind !== "click") throw new Error(`no ${a.kind}`);
        const [down, up] =
          a.button === "secondary"
            ? [RIGHT_BUTTON, RIGHT_RELEASE]
            : [LEFT_BUTTON, LEFT_RELEASE];
        const after = played(now, press(now, ui, down, a.at));
        press(after, ui, up, a.at);
        return after;
      }, b);
    const moves: Edit[] = [
      { turn: [0, 1] },
      { turn: [0, -1] },
      { turn: [0, 2] },
      { lock: [2, 1] },
      { set: [side(0, 3), WIRE] },
      { set: [side(0, 1), NO_WIRE] },
    ];
    for (const move of moves)
      for (const notes of [false, true])
        for (const source of [false, true]) {
          const b = fresh();
          const ui = game.newUi(b);
          notesModeOf(ui).on = notes;
          turningUi.of(ui).placingSource = source;
          const actions = game.hint.play.gesture?.(b, ui, ds, move, {} as never) ?? [];
          const after = perform(b, ui, actions);
          const want = game.executeMove(b, move);
          expect(turnedOf(after).tiles).toEqual(turnedOf(want).tiles);
          expect(after.values).toEqual(want.values);
          expect(ui.notes?.on).toBe(notes);
          expect(turningUi.of(ui).placingSource).toBe(source);
        }
  });
});
