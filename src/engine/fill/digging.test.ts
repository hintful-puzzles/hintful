/**
 * A probed clue kind at cells, on the `digging` fixture: stakes found by
 * digging squares.
 */

import { describe, expect, it } from "vitest";
import * as digging from "../../generated/engine/testing/fixtures/digging/digging.compiled.ts";
import { bin2hex, obfuscateBitmap } from "../game-id/obfuscate.ts";
import {
  CURSOR_DOWN,
  CURSOR_SELECT,
  CURSOR_SELECT2,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
} from "../input/pointer.ts";
import { renderScenario } from "../testing/render-scenario.ts";
import { fillGame } from "./game.ts";
import { probedList } from "./probe.ts";

const game = fillGame("digging", digging);
const P = { w: 4, h: 4, diff: 0, sizes: { fewest: 1, most: 15 } };
const probed = digging.probed;

/** The desc of a field with stakes at `places`. */
const desc = (places: readonly (readonly [number, number])[]) => {
  const bytes = Uint8Array.from([4, 4, ...places.flat()]);
  obfuscateBitmap(bytes, bytes.length * 8, false);
  return bin2hex(bytes);
};
// One stake, in the bottom right corner.
const fresh = () => game.newState(P, desc([[3, 3]]));
const dig = (cell: number, board = fresh()) =>
  game.executeMove(board, { probe: [cell] });
const open = (board: ReturnType<typeof fresh>) =>
  Array.from(board.values.keys()).filter((c) => board.values[c] === 2);
const ds = { tileSize: 32 } as Parameters<typeof game.interpretMove>[2];
const ALL_BUT_CORNER = Array.from({ length: 15 }, (_, c) => c);

describe("a probed clue kind at cells", () => {
  it("is dealt no clue, and opens a square with its count", () => {
    expect(probedList(probed, fresh()).at).toHaveLength(0);
    const board = dig(11);
    expect(open(board)).toEqual([11]);
    expect(probedList(probed, board).valueAt[11]).toBe(1);
    expect(board.fixed[11]).toBe(1);
  });

  it("floods from a clue of none, and is won with every safe square open", () => {
    const board = dig(0);
    expect(open(board)).toEqual(ALL_BUT_CORNER);
    expect(game.status(board)).toBe("solved");
    // The squares left are marked for the player.
    expect(board.values[15]).toBe(1);
  });

  it("floods round a flagged square, leaving it and the board unsolved", () => {
    const board = dig(0, game.executeMove(fresh(), { set: [5, 1] }));
    expect(board.values[5]).toBe(1);
    expect(board.fixed[5]).toBe(0);
    expect(game.status(board)).toBe("ongoing");
  });

  it("is not won by flags alone", () => {
    const staked = game.executeMove(fresh(), { set: [15, 1] });
    expect(game.status(staked)).toBe("ongoing");
  });

  it("dies on a square whose answer is not opened, revealing nothing", () => {
    const board = dig(15);
    expect(board.dead).toEqual([15]);
    expect(open(board)).toEqual([]);
    expect(game.status(board)).toBe("ongoing");
    expect(game.timerHolds?.(board)).toBe(true);
  });

  it("counts each death, and takes no move while dead", () => {
    const board = fresh();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    const press = (button: number, b = board) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, button);
    press(CURSOR_DOWN);
    const made = press(CURSOR_SELECT);
    expect(made).toEqual({ probe: [15] });
    expect(ui.deaths).toBe(1);
    const dead = dig(15);
    expect(press(CURSOR_SELECT2, dead)).toBeNull();
    expect(game.statusbarText?.(dead, ui)).toBe("Stakes: 0 / 1-15 · DEAD! · Deaths: 1");
  });

  it("opens with the primary button and stakes with the secondary", () => {
    const board = fresh();
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 0, y: 0, visible: true });
    const key = (button: number, b = board) =>
      game.interpretMove(b, ui, ds, { x: 0, y: 0 }, button);
    expect(key(CURSOR_SELECT)).toEqual({ probe: [0] });
    expect(key(CURSOR_SELECT2)).toEqual({ set: [0, 1] });
    // Neither opens a staked square.
    expect(key(CURSOR_SELECT, game.executeMove(board, { set: [0, 1] }))).toBeNull();
  });

  it("opens the square the button is let go on, showing nothing before", () => {
    const board = fresh();
    const ui = game.newUi(board);
    const size = game.computeSize(P, 32);
    const at = (c: number) => ({
      x: ((c % 4) + 0.5) * (size.w / 4),
      y: (Math.floor(c / 4) + 0.5) * (size.h / 4),
    });
    const send = (c: number, button: number) =>
      game.interpretMove(board, ui, ds, at(c), button);
    send(15, LEFT_BUTTON);
    expect(ui.deaths).toBe(0);
    send(11, LEFT_DRAG);
    expect(send(11, LEFT_RELEASE)).toEqual({ probe: [11] });
    expect(ui.deaths).toBe(0);
  });

  // Square 11 counts the one stake, in 15; the chord's move, and the board it
  // leaves, with `marked` staked.
  const chorded = (marked: number) => {
    const board = game.executeMove(dig(11), { set: [marked, 1] });
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    const made = game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT);
    return { board, ui, made };
  };

  it("opens the rest round a number whose stakes are all marked", () => {
    const { board, made } = chorded(15);
    expect(made).toEqual({ probe: [6, 7, 10, 14] });
    expect(game.status(game.executeMove(board, { probe: [6, 7, 10, 14] }))).toBe(
      "solved",
    );
  });

  it("dies on a chord past a wrong stake, opening nothing", () => {
    const { board, ui, made } = chorded(14);
    expect(made).toEqual({ probe: [6, 7, 10, 15] });
    expect(ui.deaths).toBe(1);
    const dead = game.executeMove(board, { probe: [6, 7, 10, 15] });
    expect(dead.dead).toEqual([15]);
    expect(open(dead)).toEqual([11]);
  });

  it("chords only a number with all its stakes marked", () => {
    const board = dig(11);
    const ui = game.newUi(board);
    Object.assign(ui.cursor, { x: 3, y: 2, visible: true });
    expect(game.interpretMove(board, ui, ds, { x: 0, y: 0 }, CURSOR_SELECT)).toBeNull();
  });

  it("shows which squares a chord would open while the button is held", () => {
    const board = game.executeMove(dig(11), { set: [15, 1] });
    const id = `w4h4m1M15:${desc([[3, 3]])}`;
    const size = game.computeSize(P, 32);
    const at = (c: number) => ({
      x: ((c % 4) + 0.5) * (size.w / 4),
      y: (Math.floor(c / 4) + 0.5) * (size.h / 4),
    });
    const held = (from: number) =>
      renderScenario({
        game,
        id,
        moves: [{ probe: [11] }, { set: [15, 1] }],
        presses: [LEFT_BUTTON],
        at: at(from),
      }).recording.ops;
    const still = renderScenario({
      game,
      id,
      moves: [{ probe: [11] }, { set: [15, 1] }],
    }).recording.ops;
    // Pressing an empty square shows nothing; the number shows the chord.
    expect(held(0)).toEqual(still);
    expect(held(11)).not.toEqual(still);
    const ui = game.newUi(board);
    const send = (c: number, button: number) =>
      game.interpretMove(board, ui, ds, at(c), button);
    // A drag from an empty square chords nothing.
    send(0, LEFT_BUTTON);
    send(11, LEFT_DRAG);
    expect(send(11, LEFT_RELEASE)).not.toHaveProperty("probe");
  });

  it("draws each opened square's count, and frames the square died on", () => {
    const drawn = (cell: number) =>
      renderScenario({
        game,
        id: `w4h4m1M15:${desc([[3, 3]])}`,
        moves: [{ probe: [cell] }],
      }).recording.ops;
    const texts = drawn(11).flatMap((o) => (o.op === "text" ? [o.text] : []));
    expect(texts).toContain("1");
    expect(drawn(15).length).toBeGreaterThan(drawn(11).length);
  });

  it("is solved by opening what is safe", () => {
    const solved = game.solve(fresh(), dig(15));
    if (!solved.ok) throw new Error(solved.error);
    const board = game.executeMove(dig(15), solved.move);
    expect(game.status(board)).toBe("solved");
    expect(board.dead).toBeNull();
    expect(() => game.executeMove(fresh(), { set: [0, 2] })).toThrow("by a probe");
  });
});
