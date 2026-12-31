/**
 * An explicit check (`play.check`), on the `sounding` fixture: the board is
 * won by saying the stones are found, and a wrong claim is shown one beam.
 */

import { describe, expect, it } from "vitest";
import * as sounding from "../../../generated/engine/testing/fixtures/sounding/sounding.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../../game-id/obfuscate.ts";
import {
  CURSOR_LEFT,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  CURSOR_UP,
  RIGHT_BUTTON,
} from "../../input/pointer.ts";
import { renderScenario } from "../../testing/render-scenario.ts";
import { statusAt } from "../../testing/status-at.ts";
import { findMistakes, rulesOf, solve } from "../answer.ts";
import { fillGame } from "../game.ts";
import { offersCheck } from "./check.ts";
import { probedList } from "./probe.ts";

const game = fillGame("sounding", sounding);
const P = { w: 4, h: 4, diff: 0, sizes: { fewest: 1, most: 16 } };
const probed = sounding.probed;

const desc = (places: readonly (readonly [number, number])[]) => {
  const bytes = Uint8Array.from([4, 4, ...places.flat()]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};
// One stone, in the second column of the third row: square 9.
const ID = desc([[1, 2]]);
const fresh = () => game.newState(P, ID);
type Board = ReturnType<typeof fresh>;
const move = (m: object, board: Board) => game.executeMove(board, m);
const stone = (c: number, board = fresh()) => move({ set: [c, 1] }, board);
const check = (board: Board) => move({ check: [] }, board);
const ds = { tileSize: 32 } as Parameters<typeof game.interpretMove>[2];

describe("an explicit check", () => {
  it("is what wins the board, not the marks alone", () => {
    const marked = stone(9);
    expect(game.status(marked)).toBe("ongoing");
    const checked = check(marked);
    expect(checked.checked).toBe("right");
    expect(game.status(checked)).toBe("solved");
    // Solve claims the answer and checks it.
    const got = solve(sounding, fresh(), fresh());
    if (!got.ok) throw new Error(got.error);
    expect(game.status(move(got.move, fresh()))).toBe("solved");
  });

  it("shows a wrong claim the beam it had seen wrong", () => {
    // Down the stone's column, absorbed; the claim puts it elsewhere.
    const board = check(stone(0, move({ probe: [1] }, fresh())));
    expect(board.checked).toEqual({ slot: 1, revealed: false });
    expect(game.status(board)).toBe("ongoing");
    // The next change takes the showing away.
    expect(stone(2, board).checked).toBeNull();
  });

  it("reveals a beam where none it had seen says the claim is wrong", () => {
    const board = check(stone(0));
    const { checked } = board;
    if (checked === null || checked === "right") throw new Error("not wrong");
    expect(checked.revealed).toBe(true);
    expect(probedList(probed, board).byAt[checked.slot]).toBeGreaterThanOrEqual(0);
    // The same claim is shown the same beam.
    expect(check(stone(0)).checked).toEqual(checked);
  });

  it("is offered only where no rule is broken, and not of what it judged", () => {
    expect(offersCheck(sounding, fresh())).toBe(false);
    expect(offersCheck(sounding, stone(9))).toBe(true);
    expect(offersCheck(sounding, check(stone(0)))).toBe(false);
    expect(() => check(check(stone(9)))).not.toThrow();
  });

  it("keeps a probed clue the marks break from the live errors", () => {
    const board = stone(0, move({ probe: [1] }, fresh()));
    const rules = rulesOf(sounding);
    expect(rules.violations(board, rules.grid(board))).toEqual([]);
    // Check & save still says which marks are wrong.
    expect(findMistakes(sounding, board).map((m) => m.cell)).toEqual([0]);
  });

  it("counts the wrong ones the player makes, and keeps them in a save", () => {
    const board = stone(0);
    const ui = game.newUi(board);
    const press = (button: number) =>
      game.interpretMove(board, ui, ds, { x: 0, y: 0 }, button);
    press(CURSOR_UP);
    press(CURSOR_LEFT);
    expect(ui.cursor).toMatchObject({ x: -1, y: -1 });
    expect(press(CURSOR_SELECT)).toEqual({ check: [] });
    expect(ui.deaths).toBe(1);
    expect(statusAt(game, check(board), ui)).toBe(
      "Stones: 1 / 1-16   Wrong! Guess again.   Errors: 1",
    );
    const restored = game.newUi(board);
    game.uiCodec?.decode(restored, game.uiCodec.encode(ui), board);
    expect(restored.deaths).toBe(1);
  });

  it("is drawn as a button in the rim's corner while offered", () => {
    const circles = (moves: object[]) =>
      renderScenario({ game, id: `w4h4m1M16:${ID}`, moves }).recording.ops.filter(
        (o) => o.op === "circle",
      ).length;
    // None while the marks hold fewer stones than the box may.
    expect(circles([])).toBe(0);
    expect(circles([{ set: [9, 1] }])).toBe(1);
    // A wrong one is no button, and the beam it rings takes two circles.
    expect(circles([{ probe: [1] }, { set: [0, 1] }, { check: [] }])).toBe(2);
  });
});

describe("a press of the right button at a slot", () => {
  const press = (board: Board) => {
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 1, y: -1, visible: true });
    return game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT2);
  };

  it("crosses the open squares of its line, and takes the crosses off again", () => {
    const board = stone(9);
    // Column 2 holds the stone at row 3.
    expect(press(board)).toEqual({ set: [1, 2, 5, 2, 13, 2] });
    const crossed = move(press(board) as object, board);
    expect(press(crossed)).toEqual({ set: [1, 0, 5, 0, 13, 0] });
  });

  it("is the pointer's too", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const size = game.computeSize(P, 32);
    // The slot left of the first row.
    const at = { x: 4, y: (size.h - 4 * 32) / 2 + 16 };
    expect(game.interpretMove(board, ui, ds, at, RIGHT_BUTTON)).toEqual({
      set: [0, 2, 1, 2, 2, 2, 3, 2],
    });
  });
});
