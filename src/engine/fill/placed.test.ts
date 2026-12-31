/**
 * Rows scored by place (`probed.places`), on the `wording` fixture: a row of
 * tiles with no notes, typed on a keyboard.
 */

import { describe, expect, it } from "vitest";
import * as wording from "../../generated/engine/testing/fixtures/wording/wording.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import { CURSOR_SELECT, LEFT_BUTTON, RIGHT_BUTTON } from "../input/pointer.ts";
import { randomNew } from "../random/index.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { placedKey, placedMarks } from "../solve/describe-runtime/placed.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { fillGame } from "./game.ts";
import { rowUi } from "./probe/working-row.ts";

const game = fillGame("wording", wording);
const params = game.decodeParams("4g6");

describe("placedMarks", () => {
  const cells = [0, 1, 2, 3, 4];
  const values = (w: string) => Array.from(w, (c) => c.charCodeAt(0) - 64);

  it("marks places first, then a copy the answer still has", () => {
    expect(placedMarks(values("HOTEL"), cells, values("LOLLY"))).toEqual([
      1, 2, 0, 0, 0,
    ]);
  });

  it("writes the same marks as one number", () => {
    const answer = values("HOTEL");
    const row = values("LOLLY");
    expect(placedKey(row, 0, answer, 0, 5)).toBe(1 + 2 * 3);
  });
});

describe("a board of rows scored by place", () => {
  it("is dealt, typed into and won", () => {
    const { desc } = game.newDesc(params, randomNew("placed"));
    let board = game.newState(params, desc);
    const solved = game.solve(board, board);
    expect(solved.ok).toBe(true);
    if (solved.ok !== true) return;
    board = game.executeMove(board, solved.move);
    expect(game.status(board)).toBe("solved");
    expect(game.mistakes?.find).toBeUndefined();
    expect(game.textFormat?.(board)).toMatch(/^[A-Z]{4} ####$/);
  });

  it("colors each key by the letter's best mark in any row", () => {
    const g = play("BALD", "4g6");
    // B in place beside a second B the answer has no copy for, then B
    // elsewhere: its key keeps the first.
    g.press("boob\rslab\r");
    expect((g.board().dealt as wording.Dealt).score.n).toBe(2);
    const looks = Object.fromEntries(
      (game.input.keyStatus?.(g.board(), game.newUi(g.board())) ?? []).map((k) => [
        String.fromCharCode(k.button),
        k.look,
      ]),
    );
    expect(looks).toEqual({
      A: "disc",
      B: "fill",
      L: "disc",
      O: "faint",
      S: "faint",
    });
  });
});

/** A board hiding `word`, with its `Ui` and draw state, each move told to the
 * `Ui` as the midend tells it, and each frame drawn. */
function play(word = "BALD", spec = "4g2") {
  const p = game.decodeParams(spec);
  const bytes = Uint8Array.from(word, (c) => c.charCodeAt(0) - 64);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  let board = game.newState(p, bin2hex(bytes));
  const ui = game.newUi(board);
  game.changedState?.(ui, null, board);
  const ds = game.newDrawState(board, 32);
  const input = (button: number, at = { x: 0, y: 0 }) => {
    const made = game.interpretMove(board, ui, ds, at, button);
    if (made !== null && typeof made === "object") {
      const next = game.executeMove(board, made);
      game.changedState?.(ui, board, next);
      board = next;
    }
    return made;
  };
  const press = (keys: string) => {
    for (const k of keys) input(k.charCodeAt(0));
  };
  const draw = () => {
    const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
    game.redraw(dr, game.newDrawState(board, 32), {
      state: board,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    return dr.ops;
  };
  return {
    ui,
    input,
    press,
    draw,
    board: () => board,
    say: () => statusAt(game, board, ui),
  };
}

describe("typing a row scored by place", () => {
  const SUBMIT = 13;

  it("takes letters in turn, and keeps a key the row has no room for", () => {
    const g = play();
    g.press("bolt");
    expect(rowUi.of(g.ui).entries).toEqual([2, 15, 12, 20]);
    // A full row takes no more, and the key is still the board's: declined,
    // it would reach the app's shortcuts.
    expect(g.input("n".charCodeAt(0))).not.toBeNull();
    expect(rowUi.of(g.ui).entries).toEqual([2, 15, 12, 20]);
  });

  it("sends the row on Enter wherever the frame is", () => {
    const g = play();
    g.press("bolt");
    g.input(CURSOR_SELECT);
    expect((g.board().dealt as wording.Dealt).score.n).toBe(1);
    expect(g.say()).toBe("Guess 2 of 2");
  });

  it("selects a square by a tap, to change one letter", () => {
    const g = play();
    g.press("bolt");
    // The third square: a margin, and two squares and their gaps.
    const margin = (game.computeSize(game.decodeParams("4g2"), 32).w - 4 * 36 + 4) / 2;
    g.input(LEFT_BUTTON, { x: margin + 2 * 36 + 16, y: 24 });
    g.press("a");
    expect(rowUi.of(g.ui).entries).toEqual([2, 15, 1, 20]);
    g.input(SUBMIT);
    expect((g.board().dealt as wording.Dealt).score.n).toBe(1);
  });

  it("has one action a square, so takes no secondary button", () => {
    const g = play();
    expect(game.input.ignoresSecondaryButton).toBe(true);
    g.press("bolt");
    expect(g.input(RIGHT_BUTTON, { x: 24, y: 24 })).toBeNull();
  });

  it("names the answer once the rows are used up", () => {
    const g = play();
    g.press("boat");
    g.input(SUBMIT);
    g.press("beat");
    g.input(SUBMIT);
    expect(game.status(g.board())).toBe("lost");
    expect(g.say()).toBe("Out of guesses: the answer was BALD.");
  });

  it("draws each written square's mark by shape, and no grid", () => {
    const g = play();
    g.press("blah");
    g.input(SUBMIT);
    const ops = g.draw();
    // B is in place, L and A are elsewhere, H is absent: two discs, and one
    // square filled behind the B.
    expect(ops.filter((o) => o.op === "circle")).toHaveLength(2);
    const texts = ops.flatMap((o) => (o.op === "text" ? [o] : []));
    expect(texts.map((o) => o.text)).toEqual(["B", "L", "A", "H"]);
    expect(new Set(texts.map((o) => o.rgb)).size).toBe(3);
  });
});
