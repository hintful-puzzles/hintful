/**
 * Rows that must spell a word, on the `wording` fixture: the deal from the
 * answers, the refused row's words, and a variation's rules said by what
 * broke them.
 */

import { describe, expect, it } from "vitest";
import * as wording from "../../generated/engine/testing/fixtures/wording/wording.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import { answerWords } from "../generate/word-list/index.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { NO_FLASH } from "../render/win-wave.ts";
import { seeded } from "../testing/dealt.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { statusAt } from "../testing/status-at.ts";
import { fillGame } from "./game.ts";
import { rowUi } from "./probe/working-row.ts";

const game = fillGame("wording", wording);

/** The desc hiding `word`. */
function hiding(word: string): string {
  const bytes = Uint8Array.from(word, (c) => c.charCodeAt(0) - 64);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
}

/** A board hiding `word`, with its `Ui` and draw state, each move told to the
 * `Ui` as the midend tells it, and each frame drawn. */
function play(word = "BALD", spec = "4g2") {
  const p = game.decodeParams(spec);
  let board = game.newState(p, hiding(word));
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

describe("a board whose rows spell words", () => {
  it("deals an answer from the answers list", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const p = game.decodeParams("5g6");
      const board = seeded(game, p, seed).state;
      const word = Array.from(board.held ?? [], (v) => String.fromCharCode(96 + v));
      expect(answerWords(word.length)).toContain(word.join(""));
    }
  });

  it("refuses an ID hiding no word", () => {
    const p = game.decodeParams("4g6");
    expect(() => game.newState(p, hiding("BALD"))).not.toThrow();
    expect(() => game.newState(p, hiding("XQZJ"))).toThrow();
  });

  it("does not send a row that spells none, and says why", () => {
    const g = play("BALD", "4g6");
    g.press("xqzj\r");
    expect((g.board().dealt as wording.Dealt).score.n).toBe(0);
    expect(g.say()).toBe("Guess 1 of 6: XQZJ is not in the word list");
  });

  it("has no notes mode, and a tap on the row gives it none", () => {
    const g = play("BALD", "4g6");
    expect(game.atHand?.(g.board(), g.ui)?.notesMode).toBeNull();
    g.input(LEFT_BUTTON, { x: 40, y: 20 });
    expect(g.ui.cursor.visible).toBe(true);
    expect(game.atHand?.(g.board(), g.ui)?.notesMode).toBeNull();
  });

  it("says nothing of the list until every square is written", () => {
    const g = play("BALD", "4g6");
    g.press("xqz");
    expect(g.say()).toBe("Guess 1 of 6");
  });

  it("holds a hard board's rows to the marks, naming the letter", () => {
    const g = play("BALD", "4g6h");
    // B in place, A elsewhere.
    g.press("boat\r");
    g.press("coat\r");
    expect(g.say()).toBe("Guess 2 of 6: keep the B in place 1");
    g.press("\b\b\b\b");
    g.press("bolt");
    expect(g.say()).toBe("Guess 2 of 6: use the A again");
    expect((g.board().dealt as wording.Dealt).score.n).toBe(1);
  });

  it("lists the answers and marks those that fit every score", () => {
    const g = play("BALD", "4g6");
    g.press("boat\r");
    const aid = game.reference;
    const items = () =>
      aid?.model(g.board(), g.ui).sections.flatMap((s) => s.items) ?? [];
    const status = (word: string) => items().find((i) => i.key === word)?.status;
    expect(status("bald")).toBe("outstanding");
    // B is in place, so a word without it there is ruled out, and listed yet.
    expect(status("coal")).toBe("ruledOut");
    expect(items().length).toBeGreaterThan(1000);
  });

  it("writes a picked word into the row, ready to send", () => {
    const g = play("BALD", "4g6");
    expect(game.reference?.select(g.board(), g.ui, "bald")).not.toBeNull();
    expect(rowUi.of(g.ui).entries).toEqual([2, 1, 12, 4]);
    expect(g.say()).toBe("Guess 1 of 6: ready to submit.");
    expect(game.reference?.select(g.board(), g.ui, "bald")).toBeNull();
    expect(game.reference?.select(g.board(), g.ui, "xqzj")).toBeNull();
  });
});

describe("the hint of a board of words", () => {
  /** Follow the hint until the board ends, every step's row sent. */
  function follow(word: string, spec = "4g6") {
    const g = play(word, spec);
    const rungs: string[] = [];
    while (game.status(g.board()) === "ongoing") {
      const hint = game.hint.plan(g.board(), undefined, g.ui);
      if (hint.ok !== true) throw new Error("no hint");
      const [step] = hint.steps;
      rungs.push(step.rung ?? "");
      const { move } = step;
      if (!("row" in move) || move.row === undefined) throw new Error("no row");
      Object.assign(rowUi.of(g.ui), { entries: [...move.row], ready: true });
      g.input(13);
    }
    return { rungs, status: game.status(g.board()) };
  }

  it("opens, narrows, and finds the word within the rows", () => {
    for (const word of ["BALD", "GILL", "COLD", "ZEST", "FIZZ"]) {
      const { rungs, status } = follow(word);
      expect([word, status]).toEqual([word, "solved"]);
      expect(rungs[0]).toBe("opening");
      expect(new Set(rungs.slice(1)).has("opening")).toBe(false);
    }
  });

  it("names a word that cannot win as one, and the last word as the only one", () => {
    const seen = new Set<string>();
    for (const word of ["BALD", "GILL", "COLD", "ZEST", "FIZZ", "WILL", "HOST"])
      for (const rung of follow(word).rungs) seen.add(rung);
    expect([...seen].sort()).toEqual(["best", "only", "opening", "split"]);
  });

  it("suggests rows a hard board takes", () => {
    for (const word of ["BALD", "GILL", "COLD"])
      expect(follow(word, "4g20h").status).toBe("solved");
  });

  it("says what it counted, and rings the row it suggests", () => {
    const g = play("BALD", "4g6");
    const hint = game.hint.plan(g.board(), undefined, g.ui);
    if (hint.ok !== true) throw new Error("no hint");
    expect(hint.steps).toHaveLength(1);
    expect(hint.steps[0].explanation).toMatch(
      /^Nothing is scored yet. Guess [A-Z]{4} in the ringed squares.* common words will be left\.$/,
    );
  });
});
