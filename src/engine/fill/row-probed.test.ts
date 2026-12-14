/**
 * A probed clue kind at the board, on the `guessing` fixture: a hidden row
 * found by writing rows, each scored.
 */

import { describe, expect, it } from "vitest";
import * as guessing from "../../generated/engine/testing/fixtures/guessing/guessing.compiled.ts";
import {
  DESC_CONTRADICTORY,
  DESC_TOO_SHORT,
  validateDesc,
} from "../contract/desc-error.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import { Midend } from "../midend/midend.ts";
import { randomNew } from "../random/index.ts";
import { fillGame } from "./game.ts";

const game = fillGame("guessing", guessing);
const P = { w: 4, h: 1, diff: 0, sizes: { colors: 4, tries: 3 } };

/** The desc of a board hiding `answer`. */
const desc = (answer: readonly number[]) => {
  const bytes = Uint8Array.from(answer);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};
const fresh = () => game.newState(P, desc([1, 2, 2, 3]));
const write = (row: number[], board = fresh()) => game.executeMove(board, { row });
const score = (board: ReturnType<typeof fresh>) =>
  board.dealt.score.peg.map((peg, k) => [
    peg,
    board.dealt.score.black[k],
    board.dealt.score.total[k],
  ]);

describe("a probed clue kind at the board", () => {
  it("deals a board of no row, holding the answer its desc masks", () => {
    const { desc: dealt } = game.newDesc(P, randomNew("rows"));
    const board = game.newState(P, dealt);
    expect(board.held).toHaveLength(4);
    expect(score(board)).toEqual([]);
    expect(Array.from(board.values)).toEqual([0, 0, 0, 0]);
  });

  it("is a board of one row, which its params allow", () => {
    expect(game.validateParams?.(P, true)).toBeNull();
    const id = `${game.encodeParams(P, false)}:${desc([1, 2, 2, 3])}`;
    expect(new Midend(game).newGameFromId(id)).toBeNull();
  });

  it("scores each row written by the kind's meaning", () => {
    // Two in place (the first 2 and the 3), and one more number of the
    // answer's out of place (a 2); then none of the answer's.
    const board = write([4, 4, 4, 4], write([2, 2, 4, 3]));
    expect(score(board)).toEqual([
      [[2, 2, 4, 3], 2, 3],
      [[4, 4, 4, 4], 0, 0],
    ]);
    expect(game.status(board)).toBe("ongoing");
  });

  it("is won by the row that is the answer, and takes no row after", () => {
    const board = write([1, 2, 2, 3]);
    expect(game.status(board)).toBe("solved");
    expect(() => write([1, 1, 1, 1], board)).toThrow("over");
  });

  it("is lost once its rows are used, and won by the last", () => {
    const two = write([1, 1, 1, 1], write([4, 4, 4, 4]));
    expect(game.status(write([2, 2, 2, 2], two))).toBe("lost");
    expect(game.status(write([1, 2, 2, 3], two))).toBe("solved");
  });

  it("is solved by writing the answer", () => {
    const board = fresh();
    const solved = game.solve?.(board, board);
    expect(solved).toEqual({ ok: true, move: { row: [1, 2, 2, 3] } });
  });

  it("refuses a row of the wrong length or with a value no square takes", () => {
    for (const row of [
      [1, 2, 3],
      [1, 2, 3, 5],
      [0, 1, 2, 3],
    ])
      expect(() => write(row)).toThrow("no row");
  });

  it("deals every slot's notes full, and places none as they narrow", () => {
    const board = fresh();
    expect(Array.from(board.pencil ?? [])).toEqual([30, 30, 30, 30]);
    // One value left in a slot is the player's note, and no peg.
    const narrowed = game.executeMove(board, { notes: [0, 1 << 1] });
    expect(narrowed.pencil?.[0]).toBe(1 << 1);
    expect(Array.from(narrowed.values)).toEqual([0, 0, 0, 0]);
    expect(() => game.executeMove(board, { set: [0, 1] })).toThrow("places no value");
    expect(game.revealOne).toBeUndefined();
    expect(game.markAll).toBeUndefined();
    expect(game.hint).toBeDefined();
  });

  it("finds a slot whose notes left its answer out, and puts them all back", () => {
    // The first slot loses its 1, the second all it had; the third keeps its
    // answer alone.
    const board = game.executeMove(fresh(), {
      notes: [0, 0b11100, 1, 0, 2, 1 << 2],
    });
    const mistakes = game.findMistakes?.(board) ?? [];
    expect(mistakes).toEqual([
      { cell: 0, kind: "note" },
      { cell: 1, kind: "note" },
    ]);
    const cleared = (game.clearMistakes?.(board, mistakes) ?? []).reduce(
      (b, move) => game.executeMove(b, move),
      board,
    );
    expect(Array.from(cleared.pencil ?? [])).toEqual([30, 30, 1 << 2, 30]);
  });

  it("judges no note once the board is over", () => {
    const wrong = game.executeMove(fresh(), { notes: [0, 1 << 2] });
    expect(game.findMistakes?.(wrong)).toHaveLength(1);
    expect(game.findMistakes?.(write([1, 2, 2, 3], wrong))).toEqual([]);
  });

  it("finds no live error in what a row scored", () => {
    // Every score the rows can give, a slot narrowed against them included.
    const board = write([4, 4, 4, 4], write([2, 2, 4, 3]));
    const narrowed = game.executeMove(board, { notes: [0, 1 << 4] });
    for (const b of [board, narrowed])
      expect(game.rules?.violations(b, b.values)).toEqual([]);
  });

  it("empties a square back to the notes it was dealt", () => {
    const narrowed = game.executeMove(fresh(), { notes: [0, 1 << 2] });
    const emptied = game.executeMove(narrowed, {
      type: "set",
      x: 0,
      y: 0,
      n: 0,
      pencil: false,
    });
    expect(emptied.pencil?.[0]).toBe(30);
  });

  it("types a note into a slot, and no value outside notes", () => {
    const board = fresh();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 0, y: 0, visible: true });
    const ds = { tileSize: 48 } as Parameters<typeof game.interpretMove>[2];
    // A move carries fields; a press that does nothing answers `null` or the
    // `Ui`'s update.
    const press = (key: string) => {
      const got = game.interpretMove(board, ui, ds, { x: 0, y: 0 }, key.charCodeAt(0));
      return typeof got === "object" && got !== null ? got : "nothing";
    };
    expect(press("2")).toBe("nothing");
    // Nor does a clear, on a slot with every value.
    expect(press("\b")).toBe("nothing");
    // The press that did nothing may have put the selection away.
    ui.cursor.visible = true;
    ui.pencilMode = true;
    expect(press("2")).toMatchObject({ type: "set", n: 2, pencil: true });
  });

  it("refuses a desc cut short, or holding a value no square takes", () => {
    expect(validateDesc(game, P, desc([1, 2, 3]))).toBe(DESC_TOO_SHORT);
    expect(validateDesc(game, P, desc([1, 2, 3, 5]))).toBe(DESC_CONTRADICTORY);
  });
});
