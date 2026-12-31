/**
 * A probed clue kind at the board, on the `guessing` fixture: a hidden row
 * found by writing rows, each scored.
 */

import { describe, expect, it } from "vitest";
import * as guessing from "../../../generated/engine/testing/fixtures/guessing/guessing.compiled.ts";
import { BLACK, FREE, WHITE } from "../../color/colors.ts";
import {
  DESC_CONTRADICTORY,
  DESC_TOO_SHORT,
  validateDesc,
} from "../../contract/desc-error.ts";
import type { Color } from "../../contract/types.ts";
import { bin2hex, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import { describeParams } from "../../game-id/param-label.ts";
import { paramsError } from "../../game-id/params.ts";
import type { PointerAction } from "../../input/hint-gesture.ts";
import {
  CURSOR_LEFT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  RIGHT_BUTTON,
} from "../../input/pointer.ts";
import { Midend } from "../../midend/midend.ts";
import { randomNew } from "../../random/index.ts";
import { NO_FLASH } from "../../render/win-wave.ts";
import { RecordingDrawing, rgbLabel } from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../testing/render-scenario.ts";
import { statusAt } from "../../testing/status-at.ts";
import { fillGame } from "../game.ts";
import { notesModeOf } from "../play.ts";
import { rowUi } from "./working-row.ts";

const game = fillGame("guessing", guessing);
const SUBMIT = 13;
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
  (board.dealt as guessing.Dealt).score.peg.map((peg, k) => [
    peg,
    (board.dealt as guessing.Dealt).score.black[k],
    (board.dealt as guessing.Dealt).score.total[k],
  ]);

describe("a probed clue kind at the board", () => {
  it("deals a board of no row, holding the answer its desc masks", () => {
    const { desc: dealt } = game.newDesc(P, randomNew("rows"));
    const board = game.newState(P, dealt);
    expect(board.held).toHaveLength(4);
    expect(score(board)).toEqual([]);
    expect(Array.from(board.values)).toEqual([0, 0, 0, 0]);
  });

  it("scores a row longer than a mask's 32 bits", () => {
    const long = { ...P, w: 40 };
    const answer = Array.from({ length: 40 }, (_, c) => (c < 36 ? 1 : 2));
    const row = Array.from({ length: 40 }, (_, c) => (c < 34 ? 1 : 3));
    const board = game.executeMove(game.newState(long, desc(answer)), { row });
    // 34 ones in place; the answer has no three.
    expect(score(board)).toEqual([[row, 34, 34]]);
  });

  it("writes its fields by their letters, and reads them in any order", () => {
    const full = { ...P, variations: ["blanks"] };
    expect(game.encodeParams(full, true)).toBe("c4p4t3bm");
    expect(game.encodeParams(P, false)).toBe("c4p4t3Bm");
    const decoded = game.decodeParams("Mt5p3c6b");
    expect(decoded).toEqual({
      ...P,
      w: 3,
      variations: ["blanks", "no duplicates"],
      sizes: { colors: 6, tries: 5 },
    });
    // A field a string leaves out is its default, a variation off.
    expect(game.decodeParams("p5")).toEqual({
      ...P,
      w: 5,
      sizes: { colors: 4, tries: 6 },
    });
    expect(() => game.decodeParams("c4x")).toThrow('have a "x"');
  });

  it("names a board by its row and its rows, or by its own name", () => {
    const titles = game.menu.boards.map((p) => game.menu.title?.(p) ?? null);
    expect(titles).toEqual(["Small", null]);
    expect(describeParams(game, game.menu.boards[1])).toBe("5x8, 6 colors");
  });

  it("has no grid to turn, and the dialog fields of its settings alone", () => {
    expect(game.transposeParams).toBeUndefined();
    expect(game.paramConfig.map((i) => i.name)).toEqual([
      "Colors",
      "Places",
      "Guesses",
      "Allow blanks",
      "No duplicates",
    ]);
  });

  it("refuses the boards no deal can be made of", () => {
    const distinct = { ...P, variations: ["no duplicates"] };
    expect(paramsError(game, distinct, true)).toBeNull();
    expect(paramsError(game, { ...distinct, w: 5 }, true)).toBe(
      "Colors must be at least 5 with no duplicates.",
    );
    expect(
      paramsError(game, { ...P, w: 1001, sizes: { colors: 4, tries: 10 } }, true),
    ).toBe("Places times guesses must be at most 10000.");
  });

  it("is a board of one row, which its params allow", () => {
    expect(game.validateParams(P, true)).toBeNull();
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
    const solved = game.solve(board, board);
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
    expect(game.search).toBeUndefined();
    expect(game.markAll).toBeUndefined();
  });

  it("finds a slot whose notes left its answer out, and puts them all back", () => {
    // The first slot loses its 1, the second all it had; the third keeps its
    // answer alone.
    const board = game.executeMove(fresh(), {
      notes: [0, 0b11100, 1, 0, 2, 1 << 2],
    });
    const mistakes = game.mistakes?.find?.(board) ?? [];
    expect(mistakes).toEqual([
      { cell: 0, kind: "note" },
      { cell: 1, kind: "note" },
    ]);
    const cleared = (game.mistakes?.clear?.(board, mistakes) ?? []).reduce(
      (b, move) => game.executeMove(b, move),
      board,
    );
    expect(Array.from(cleared.pencil ?? [])).toEqual([30, 30, 1 << 2, 30]);
  });

  it("judges no note once the board is over", () => {
    const wrong = game.executeMove(fresh(), { notes: [0, 1 << 2] });
    expect(game.mistakes?.find?.(wrong)).toHaveLength(1);
    expect(game.mistakes?.find?.(write([1, 2, 2, 3], wrong))).toEqual([]);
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
    const ds = { tileSize: 48 };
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
    notesModeOf(ui).on = true;
    expect(press("2")).toMatchObject({ type: "set", n: 2, pencil: true });
  });

  it("refuses a desc cut short, or holding a value no square takes", () => {
    expect(validateDesc(game, P, desc([1, 2, 3]))).toBe(DESC_TOO_SHORT);
    expect(validateDesc(game, P, desc([1, 2, 3, 5]))).toBe(DESC_CONTRADICTORY);
  });
});

describe("the row being written", () => {
  const BACKSPACE = "\b";
  /** A board with its `Ui` and draw state, and the gestures on them, the
   * `Ui` told of each move as the midend tells it. */
  const play = (params = P, answer = [1, 2, 2, 3]) => {
    let board = game.newState(params, desc(answer));
    const ui = game.newUi(board);
    game.changedState?.(ui, null, board);
    const ds = game.newDrawState(board, 32);
    const moved = (next: typeof board) => {
      game.changedState?.(ui, board, next);
      board = next;
    };
    const input = (p: { x: number; y: number }, button: number) => {
      const made = game.interpretMove(board, ui, ds, p, button);
      if (made !== null && typeof made === "object")
        moved(game.executeMove(board, made));
      return made;
    };
    const press = (...keys: (string | number)[]) => {
      for (const k of keys)
        input({ x: 0, y: 0 }, typeof k === "number" ? k : k.charCodeAt(0));
    };
    /** Each square of the row's pixel, found as a press finds it. */
    const tap = (column: number, button: number, row: "written" | "grid") => {
      const size = game.computeSize(params, 32);
      // The rows' band is a quarter of a square above and below them, a row
      // a square and a little more, and the grid's one row is below that.
      const band = 16 + (params.sizes?.tries ?? 0) * 36;
      const y =
        row === "grid"
          ? band + Math.floor((size.h - band) / 2)
          : 24 + (board.dealt as guessing.Dealt).score.n * 36;
      // The button is past the last square, a gap of a quarter between.
      const target = Math.min(column, params.w - 1);
      for (let x = 0; x < size.w; x++) {
        const probe = game.newUi(board);
        game.changedState?.(probe, null, board);
        const made = game.interpretMove(board, probe, ds, { x, y }, button);
        if (made === null) continue;
        if (!probe.cursor.visible || probe.cursor.x !== target) continue;
        return input({ x: x + 16 + (column - target) * 40, y }, button);
      }
      return null;
    };
    return {
      ui,
      press,
      tap,
      moved,
      board: () => board,
      say: () => statusAt(game, board, ui),
    };
  };
  const LEFT = 0x200;

  it("takes a value in each square in turn, and Enter on the button sends it", () => {
    const { ui, press, board, say } = play();
    expect(say()).toBe("Guess 1 of 3");
    press("4", "4", "4");
    expect(rowUi.of(ui).entries).toEqual([4, 4, 4, 0]);
    press("4");
    expect(say()).toBe("Guess 1 of 3: ready to submit.");
    expect(score(board())).toEqual([]);
    press(CURSOR_SELECT);
    expect(score(board())).toEqual([[[4, 4, 4, 4], 0, 0]]);
    expect(rowUi.of(ui).entries).toEqual([0, 0, 0, 0]);
    expect(say()).toBe("Guess 2 of 3");
  });

  it("says how the board ended, and takes no row after", () => {
    const won = play();
    won.press("1", "2", "2", "3", SUBMIT);
    expect(won.say()).toBe("Solved in 1 guess.");
    won.press("1");
    expect(rowUi.of(won.ui).entries).toEqual([0, 0, 0, 0]);
    const lost = play();
    for (let k = 0; k < 3; k++) lost.press("4", "4", "4", "4", SUBMIT);
    expect(lost.say()).toBe("Out of guesses: the answer is revealed.");
  });

  it("puts the highlight away at a second tap on the chosen square", () => {
    const { ui, tap } = play();
    for (const row of ["written", "grid"] as const) {
      tap(2, LEFT, row);
      expect(ui.cursor).toMatchObject({ x: 2, visible: true });
      tap(2, LEFT, row);
      expect(ui.cursor.visible).toBe(false);
    }
  });

  it("rubs out with the board's erase letter, in either case", () => {
    const { ui, press } = play();
    press("4", "1", "2");
    press("d");
    expect(rowUi.of(ui).entries).toEqual([4, 1, 0, 0]);
    press("D");
    expect(rowUi.of(ui).entries).toEqual([4, 0, 0, 0]);
  });

  it("hints a row with the squares the player holds still held", () => {
    const { ui, press, board } = play();
    press("4", CURSOR_LEFT, CURSOR_SELECT2);
    expect(rowUi.of(ui).holds).toEqual([true, false, false, false]);
    const plan = game.hint.plan(board(), undefined, ui);
    if (plan.ok !== true) throw new Error("no hint");
    expect(plan.steps[0].move).toMatchObject({ kept: [0] });
  });

  it("carries a held square into the next row, past which Backspace rubs", () => {
    const { ui, press, board, moved } = play();
    press("4", "1", "1", "1", CURSOR_LEFT, CURSOR_LEFT, CURSOR_LEFT, CURSOR_LEFT);
    press(CURSOR_SELECT2);
    expect(rowUi.of(ui).holds).toEqual([true, false, false, false]);
    const before = board();
    press(SUBMIT);
    expect(rowUi.of(ui).entries).toEqual([4, 0, 0, 0]);
    press("2", BACKSPACE, BACKSPACE);
    expect(rowUi.of(ui).entries).toEqual([4, 0, 0, 0]);
    // Undone, the row is the holds that board had: none.
    moved(before);
    expect(rowUi.of(ui).holds).toEqual([false, false, false, false]);
    expect(rowUi.of(ui).entries).toEqual([0, 0, 0, 0]);
  });

  it("keeps the row in a save, held squares marked", () => {
    const { ui, press, board } = play();
    press("3", "1", CURSOR_LEFT, CURSOR_LEFT, CURSOR_SELECT2);
    const saved = game.uiCodec?.encode(ui) as string;
    expect(saved).toBe("3_,1,0,0");
    const fresh = game.newUi(board());
    game.uiCodec?.decode(fresh, saved, board());
    expect(rowUi.of(fresh).entries).toEqual([3, 1, 0, 0]);
    expect(rowUi.of(fresh).holds).toEqual([true, false, false, false]);
    game.uiCodec?.decode(fresh, "9,1", board());
    expect(rowUi.of(fresh).entries).toEqual([0, 1, 0, 0]);
  });

  it("leaves the row alone while a value is noted below it", () => {
    const { ui, press, tap, board } = play();
    press("3");
    tap(1, LEFT, "grid");
    expect(ui.notes?.on).toBe(true);
    press("2");
    expect(board().pencil?.[1]).toBe(30 & ~(1 << 2));
    expect(rowUi.of(ui).entries).toEqual([3, 0, 0, 0]);
    // A tap on the row writes into it again.
    tap(2, LEFT, "written");
    expect(ui.notes?.on).toBe(false);
    press("4");
    expect(rowUi.of(ui).entries).toEqual([3, 0, 4, 0]);
  });

  it("sends the row by a tap on the button past it, once it can go", () => {
    const { press, tap, board } = play();
    press("4", "4", "4");
    tap(4, LEFT, "written");
    expect(score(board())).toEqual([]);
    press("4");
    tap(4, LEFT, "written");
    expect(score(board())).toHaveLength(1);
  });

  it("will not send a row that breaks a rule, and says which", () => {
    const distinct = { ...P, variations: ["no duplicates"] };
    const { press, ui, board, say } = play(distinct, [1, 2, 3, 4]);
    press("1", "1");
    expect(say()).toBe("Guess 1 of 3: no number may repeat");
    press("2", "3", CURSOR_SELECT, SUBMIT);
    expect(rowUi.of(ui).ready).toBe(false);
    expect(score(board())).toEqual([]);
  });

  it("sends a row with blanks where the board takes them, one value at least", () => {
    const blanks = { ...P, variations: ["blanks"] };
    const { ui, press, board, say } = play(blanks);
    press(SUBMIT);
    expect(score(board())).toEqual([]);
    press("1");
    expect(say()).toBe("Guess 1 of 3: ready to submit.");
    press(SUBMIT);
    expect(score(board())).toEqual([[[1, 0, 0, 0], 1, 1]]);
    expect(rowUi.of(ui).entries).toEqual([0, 0, 0, 0]);
    expect(() => write([0, 0, 0, 0], board())).toThrow("no row");
  });

  it("finds no repeat among a row's blanks", () => {
    const both = { ...P, variations: ["blanks", "no duplicates"] };
    const { press, board, say } = play(both, [1, 2, 3, 4]);
    press("1");
    expect(say()).toBe("Guess 1 of 3: ready to submit.");
    press(SUBMIT);
    expect(score(board())).toHaveLength(1);
  });

  it("offers a Submit key beside the values", () => {
    const keys = game.input.requestKeys?.(P) ?? [];
    expect(keys.at(-1)).toEqual({ button: SUBMIT, label: "Submit" });
    expect(keys.map((k) => k.label).slice(0, 4)).toEqual(["1", "2", "3", "4"]);
  });
});

describe("a row board's hint", () => {
  /** The steps of the hint on `board`, the midend's way. */
  const planned = (board: ReturnType<typeof fresh>) => {
    const plan = game.hint.plan(board, undefined, game.newUi(board));
    if (plan.ok !== true) throw new Error(`no hint: ${JSON.stringify(plan.error)}`);
    return plan.steps;
  };

  it("suggests a first row by what it leaves, of all the rows", () => {
    const steps = planned(fresh());
    expect(steps.map((s) => s.rung)).toEqual(["opening"]);
    // Two of each number from four squares up, where numbers may repeat.
    expect(steps[0].move).toEqual({ row: [1, 1, 2, 2], kept: [] });
    expect(steps[0].explanation).toContain("of the 256 rows will be left");
  });

  it("strikes what a score proves before suggesting, and counts what is left", () => {
    // 4 4 4 4 scores nothing, so no square holds a 4.
    const steps = planned(write([4, 4, 4, 4]));
    expect(steps.map((s) => s.rung)).toEqual(["scoredNothing", "best"]);
    expect(steps[0].explanation).toMatch(/scored nothing.*magenta/);
    expect(steps[1].explanation).toMatch(/^81 rows fit every score so far/);
    const { row } = steps[1].move as { row: number[] };
    expect(row.every((v) => v >= 1 && v <= 3)).toBe(true);
  });

  it("suggests the row that leaves the fewest, of those that fit", () => {
    // 4 4 4 4 scored nothing, so the rows that fit are those of 1 to 3.
    const fitting = [1, 2, 3].flatMap((a) =>
      [1, 2, 3].flatMap((b) =>
        [1, 2, 3].flatMap((c) => [1, 2, 3].map((d) => [a, b, c, d])),
      ),
    );
    /** The most of `fitting` that score alike against `row`, the row aside. */
    const worst = (row: number[]) => {
      const alike = new Map<string, number>();
      for (const answer of fitting) {
        if (`${answer}` === `${row}`) continue;
        const [, black, total] = score(write(row, game.newState(P, desc(answer))))[0];
        const key = `${black},${total}`;
        alike.set(key, (alike.get(key) ?? 0) + 1);
      }
      return Math.max(...alike.values());
    };
    const step = planned(write([4, 4, 4, 4])).at(-1);
    const least = Math.min(...fitting.map(worst));
    expect(worst((step?.move as { row: number[] } | undefined)?.row ?? [])).toBe(least);
    expect(step?.explanation).toContain(`at most ${least} will be left`);
  });

  it("is followed by its row alone", () => {
    const board = fresh();
    const [step] = planned(board);
    const track = (row: number[]) =>
      game.hint.keepTrack({ row, kept: [] }, step, board);
    expect(track([1, 1, 2, 2])).toBe("completed");
    expect(track([1, 1, 2, 3])).toBe("off");
    expect(game.hint.keepTrack({ notes: [0, 2] }, step, board)).toBe("off");
  });

  it("suggests only rows that fit every score, and finds the answer by them", () => {
    for (const answer of [
      [1, 2, 2, 3],
      [4, 1, 3, 2],
      [2, 2, 2, 2],
    ]) {
      const params = { ...P, sizes: { colors: 4, tries: 8 } };
      let board = game.newState(params, desc(answer));
      while (game.status(board) === "ongoing") {
        const before = score(board);
        for (const step of planned(board)) {
          const { row } = step.move as { row?: number[] };
          // The row suggested would have scored each row written as it did.
          if (row !== undefined) {
            const were = game.newState(params, desc(row));
            for (const [peg, black, total] of before)
              expect(score(game.executeMove(were, { row: peg as number[] }))).toEqual([
                [peg, black, total],
              ]);
          }
          board = game.executeMove(board, step.move);
        }
      }
      expect(game.status(board)).toBe("solved");
    }
  });

  it("says the row is the only one left when one fits", () => {
    // Three rows that between them leave the answer alone.
    const params = { ...P, sizes: { colors: 4, tries: 5 } };
    const written = [
      [1, 2, 2, 2],
      [1, 2, 3, 2],
      [1, 3, 2, 2],
    ];
    const board = written.reduce(
      (b, row) => write(row, b),
      game.newState(params, desc([1, 2, 2, 3])),
    );
    const last = planned(board).at(-1);
    expect(last?.rung).toBe("only");
    expect(last?.move).toEqual({ row: [1, 2, 2, 3], kept: [] });
  });

  it("is played by its gestures, strikes and rows alike", () => {
    let board = game.newState(P, desc([1, 2, 2, 3]));
    const ui = game.newUi(board);
    game.changedState?.(ui, null, board);
    const ds = game.newDrawState(board, 32);
    const press = (action: PointerAction) => {
      const [at, button] =
        action.kind === "key"
          ? [{ x: 0, y: 0 }, action.code]
          : action.kind === "click"
            ? [action.at, action.button === "primary" ? LEFT_BUTTON : RIGHT_BUTTON]
            : [{ x: 0, y: 0 }, -1];
      const made = game.interpretMove(board, ui, ds, at, button);
      if (made === null || typeof made !== "object") return;
      const next = game.executeMove(board, made);
      game.changedState?.(ui, board, next);
      board = next;
    };
    // A guess that scores nothing, so the plan has a strike to make.
    for (const k of "4444") press({ kind: "key", code: k.charCodeAt(0) });
    press({ kind: "key", code: SUBMIT });
    for (const step of planned(board)) {
      for (const action of game.hint.play.gesture?.(board, ui, ds, step.move, step) ??
        [])
        press(action);
    }
    expect(Array.from(board.pencil ?? []).map((n) => n & (1 << 4))).toEqual([
      0, 0, 0, 0,
    ]);
    expect(score(board)).toHaveLength(2);
  });

  it("has no row to suggest once the board is lost", () => {
    const two = write([4, 4, 4, 4], write([4, 4, 4, 4], write([4, 4, 4, 4])));
    const plan = game.hint.plan(two, undefined, game.newUi(two));
    expect(plan.ok).toBe(false);
  });
});

describe("a row board's hint as drawn", () => {
  const TS = 32;
  /** The ops of a frame showing step `k` of the plan on `board`, less the
   * marks of the reference at `without` in its words. */
  const shown = (board: ReturnType<typeof fresh>, k: number, without?: number) => {
    const plan = game.hint.plan(board, undefined, game.newUi(board));
    if (plan.ok !== true) throw new Error("no hint");
    const step = plan.steps[k];
    const ui = game.newUi(board);
    game.changedState?.(ui, null, board);
    const colors = game.colors(DEFAULT_BACKGROUND);
    const dr = new RecordingDrawing(colors);
    game.redraw(dr, game.newDrawState(board, TS), {
      state: board,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
      hint:
        without === undefined || !step.words
          ? step
          : { ...step, words: step.words.withoutMarksOf(without) },
    });
    return {
      hatches: dr.ops.filter((o) => o.op === "hatch"),
      rings: dr.ops.filter((o) => o.op === "ring"),
      /** The suggested row's pegs, smaller than a written one's. */
      pegs: dr.ops.filter((o) => o.op === "circle" && o.r > 5 && o.r < 12),
    };
  };

  it("stripes the scored row a step reads, its squares and its score", () => {
    const { hatches } = shown(write([4, 4, 4, 4]), 0);
    expect(hatches).toHaveLength(5);
  });

  it("rings the suggested row where it is to be written, a ring a square", () => {
    const { rings, pegs } = shown(fresh(), 0);
    expect(rings).toHaveLength(4);
    expect(pegs).toHaveLength(4);
  });

  // The app finds a mark by what a frame without it lacks, so the pegs stay.
  it("keeps the suggested pegs where the ring's marks are left out", () => {
    const { rings, pegs } = shown(fresh(), 0, 0);
    expect(rings).toHaveLength(0);
    expect(pegs).toHaveLength(4);
  });
});

describe("the rows as drawn", () => {
  const TS = 32;
  const drawn = (keys: readonly (string | number)[], params = P) => {
    let board = game.newState(params, desc([1, 2, 2, 3]));
    const ui = game.newUi(board);
    game.changedState?.(ui, null, board);
    const ds = game.newDrawState(board, TS);
    for (const k of keys) {
      const code = typeof k === "number" ? k : k.charCodeAt(0);
      const made = game.interpretMove(board, ui, ds, { x: 0, y: 0 }, code);
      if (made !== null && typeof made === "object") {
        const next = game.executeMove(board, made);
        game.changedState?.(ui, board, next);
        board = next;
      }
    }
    const colors = game.colors(DEFAULT_BACKGROUND);
    const dr = new RecordingDrawing(colors);
    game.redraw(dr, ds, {
      state: board,
      prev: null,
      dir: 1,
      ui,
      animTime: 0,
      flash: NO_FLASH,
    });
    const rgb = (c: Color) => rgbLabel(c);
    const circles = dr.ops.filter((o) => o.op === "circle");
    /** The pegs of color `v`, a ring of ink round each. */
    const pegs = (v: number) =>
      circles.filter((c) => c.fillRgb === rgb(FREE[v - 1]) && c.r > 8);
    const scores = (color: Color) =>
      circles.filter((c) => c.fillRgb === rgb(color) && c.r <= 8);
    const texts = dr.ops.filter((o) => o.op === "text").map((o) => o.text);
    return { pegs, scores, texts, board };
  };
  const band = (tries: number) => 2 * Math.floor(TS / 4) + tries * (TS + 4);

  it("gives the board a row for each it takes", () => {
    const three = game.computeSize(P, TS);
    const five = game.computeSize({ ...P, sizes: { colors: 4, tries: 5 } }, TS);
    expect(five.h - three.h).toBe(2 * (TS + 4));
  });

  it("draws a written row's pegs, and a peg of its score for each scored", () => {
    // Two in place (the first 2 and the 3), one more number out of place.
    const { pegs, scores } = drawn(["2", "2", "4", "3", SUBMIT]);
    expect(pegs(2)).toHaveLength(2);
    expect(pegs(4)).toHaveLength(1);
    expect(pegs(3)).toHaveLength(1);
    expect(scores(BLACK)).toHaveLength(2);
    expect(scores(WHITE)).toHaveLength(1);
  });

  it("shows the answer in the grid once the rows are used", () => {
    const lost = drawn(
      [..."444444444444".split("")].flatMap((k, i) =>
        i % 4 === 3 ? [k, SUBMIT] : [k],
      ),
    );
    expect(game.status(lost.board)).toBe("lost");
    const shown = [1, 2, 3].flatMap((v) => lost.pegs(v));
    expect(shown).toHaveLength(4);
    for (const peg of shown) expect(peg.cy).toBeGreaterThan(band(3));
  });

  it("numbers the pegs on L, and takes the numbers off on L again", () => {
    const row = ["4", "4"];
    expect(drawn(row).texts).not.toContain("4");
    expect(drawn([...row, "l"]).texts.filter((t) => t === "4").length).toBeGreaterThan(
      1,
    );
    expect(drawn([...row, "l", "L"]).texts).not.toContain("4");
  });

  it("types the tenth value by 0", () => {
    const params = { ...P, sizes: { colors: 10, tries: 3 } };
    const { pegs } = drawn(["0"], params);
    expect(pegs(10)).toHaveLength(1);
    expect((game.input.requestKeys?.(params) ?? []).map((k) => k.label)).toContain("0");
  });

  it("writes each row and its score above the grid's text", () => {
    const board = write([2, 2, 4, 3]);
    expect(game.textFormat?.(board)?.split("\n")[0]).toBe(" 2  2  4  3  ##+");
  });
});
