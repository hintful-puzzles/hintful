/**
 * The input of a board numbered along one path (`input.ts`), on the
 * `winding` fixture: its 4x4 board steps corners included.
 */

import { describe, expect, it } from "vitest";
import * as stepping from "../../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { UI_UPDATE } from "../../contract/game.ts";
import type { Point } from "../../contract/types.ts";
import {
  CURSOR_RIGHT,
  CURSOR_SELECT,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MOD_NUM_KEYPAD,
  RIGHT_BUTTON,
  RIGHT_RELEASE,
} from "../../input/pointer.ts";
import { NO_FLASH } from "../../render/win-wave.ts";
import { opsOfKind, RecordingDrawing } from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../testing/render-scenario.ts";
import type { Edit } from "../edit.ts";
import { fillGame } from "../game.ts";
import {
  SEQUENCE_ENTRY,
  SEQUENCE_HELD,
  SEQUENCE_OFFERED,
  SEQUENCE_PATH,
  SEQUENCE_TARGET,
  sequenceRender,
} from "./draw.ts";
import { sequenceUiOf } from "./selection.ts";
import { joinSlot } from "./sequence.ts";

const game = fillGame("winding", stepping);
const TS = 40;

const BACKSPACE = 8;

/** A board being played: each input goes through the game's own hooks, as the
 * midend drives them. */
function play(params: string, desc: string) {
  let board = game.newState(game.decodeParams(params), desc);
  const ui = game.newUi(board);
  const ds = game.newDrawState(board, TS);
  const layout = sequenceRender(stepping).layout(board, TS);
  const moves: Edit[] = [];
  const send = (p: Point, button: number) => {
    const made = game.interpretMove(board, ui, ds, p, button);
    if (made === null || made === UI_UPDATE) return made;
    const next = game.executeMove(board, made as Edit);
    game.changedState?.(ui, board, next);
    board = next;
    moves.push(made as Edit);
    return made;
  };
  const at = (c: number): Point => {
    const m = layout.center(c);
    return { x: Math.round(m.x), y: Math.round(m.y) };
  };
  const self = {
    ui,
    seq: () => sequenceUiOf(ui),
    moves,
    values: () => [...board.values],
    board: () => board,
    ds,
    at,
    send,
    tap(c: number) {
      send(at(c), LEFT_BUTTON);
      send(at(c), LEFT_RELEASE);
    },
    right(c: number) {
      send(at(c), RIGHT_BUTTON);
      send(at(c), RIGHT_RELEASE);
    },
    drag(...cells: number[]) {
      send(at(cells[0]), LEFT_BUTTON);
      for (const c of cells.slice(1)) send(at(c), LEFT_DRAG);
      send(at(cells[cells.length - 1]), LEFT_RELEASE);
    },
    key(code: number | string) {
      return send({ x: 0, y: 0 }, typeof code === "number" ? code : code.charCodeAt(0));
    },
    ops() {
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, game.newDrawState(board, TS), {
        prev: null,
        state: board,
        dir: 1,
        ui,
        animTime: 0,
        flash: NO_FLASH,
      });
      return dr.ops;
    },
  };
  return self;
}

/** The 4x4 board with 1 given on its first square. */
const bare = () => play("4x4mCde", "1o");

const fills = (ops: ReturnType<ReturnType<typeof bare>["ops"]>, color: number) =>
  opsOfKind(ops, "rect").filter((r) => r.color === color && r.w === TS - 1);

describe("placing the number after the one held", () => {
  it("places it on the square pressed beside it, and offers the next", () => {
    const g = bare();
    g.tap(0);
    expect(fills(g.ops(), SEQUENCE_HELD)).toHaveLength(1);
    expect(g.seq().select).toBe(2);
    // Each square beside it shows the number offered.
    const offered = opsOfKind(g.ops(), "text").filter(
      (t) => t.color === SEQUENCE_OFFERED,
    );
    expect(offered.map((t) => t.text)).toEqual(["2", "2", "2"]);
    g.tap(1);
    expect(g.values()[1]).toBe(2);
    expect(g.seq().select).toBe(3);
    g.tap(2);
    expect(g.values()[2]).toBe(3);
  });

  it("offers the one below on a second press, and lets go on a third", () => {
    const lone = play("4x4mCde", "1h9f");
    lone.tap(9);
    expect([lone.seq().select, lone.seq().dir]).toEqual([10, 1]);
    lone.tap(9);
    expect([lone.seq().select, lone.seq().dir]).toEqual([8, -1]);
    lone.tap(9);
    expect([lone.seq().held, lone.seq().select]).toEqual([-1, 0]);
  });

  it("goes round the two numbers on a square tapped again, then empties it", () => {
    const g = play("4x4mCde", "1h9f");
    g.tap(9);
    g.tap(5);
    expect(g.values()[5]).toBe(10);
    g.tap(5);
    expect(g.values()[5]).toBe(8);
    g.tap(5);
    expect(g.values()[5]).toBe(0);
  });

  it("goes round them with the right button too", () => {
    const g = play("4x4mCde", "1h9f");
    g.tap(9);
    g.right(5);
    expect(g.values()[5]).toBe(8);
    g.right(5);
    expect(g.values()[5]).toBe(10);
    g.right(5);
    expect(g.values()[5]).toBe(0);
  });

  it("moves past a run already placed, unless the preference is off", () => {
    for (const skip of [true, false]) {
      // 3 and 4 placed, then 2 between them and the 1 held.
      const g = bare();
      g.seq().skipRuns = skip;
      g.key(CURSOR_RIGHT);
      g.key(CURSOR_RIGHT);
      g.key("3");
      g.key(CURSOR_RIGHT);
      g.key("4");
      g.tap(0);
      g.tap(1);
      expect(g.values().slice(0, 4)).toEqual([1, 2, 3, 4]);
      expect(g.seq().held).toBe(skip ? 3 : 1);
    }
  });
});

describe("a typed number", () => {
  it("is shown as typed, joined to its neighbor, and placed by Enter", () => {
    const g = bare();
    g.key(CURSOR_RIGHT);
    g.key("2");
    expect(g.values()[1]).toBe(0);
    const lines = opsOfKind(g.ops(), "line").filter((l) => l.color === SEQUENCE_PATH);
    expect(lines).toHaveLength(2);
    g.key(CURSOR_SELECT);
    expect(g.values()[1]).toBe(2);
  });

  it("is rubbed out a digit at a time", () => {
    const g = bare();
    g.key(CURSOR_RIGHT);
    g.key("1");
    g.key("2");
    expect(g.seq().typingNumber).toBe(12);
    g.key(BACKSPACE);
    expect(g.seq().typingNumber).toBe(1);
    g.key(BACKSPACE);
    expect(g.seq().typingCell).toBe(-1);
    expect(g.moves).toEqual([]);
  });

  it("is placed by the next press, into a square selected by one", () => {
    const g = bare();
    g.tap(10);
    g.key("7");
    g.tap(15);
    expect(g.values()[10]).toBe(7);
  });

  it("stays held where it was typed, offering the way the path is open", () => {
    const g = bare();
    g.tap(10);
    g.key("7");
    g.key(CURSOR_SELECT);
    expect([g.values()[10], g.seq().held, g.seq().dir, g.seq().select]).toEqual([
      7, 10, 1, 8,
    ]);
    // The last number can only be reached from below.
    const h = bare();
    h.tap(10);
    h.key("1");
    h.key("6");
    h.key(CURSOR_SELECT);
    expect([h.values()[10], h.seq().held, h.seq().dir, h.seq().select]).toEqual([
      16, 10, -1, 15,
    ]);
  });

  it("takes no digit from a number pad that moves", () => {
    const g = bare();
    g.seq().padMoves = true;
    g.key(CURSOR_RIGHT);
    g.key(MOD_NUM_KEYPAD | "3".charCodeAt(0));
    expect([g.ui.cursor.x, g.ui.cursor.y]).toEqual([2, 1]);
    expect(g.seq().typingCell).toBe(-1);
    g.seq().padMoves = false;
    g.key(MOD_NUM_KEYPAD | "3".charCodeAt(0));
    expect(g.seq().typingNumber).toBe(3);
  });
});

describe("a drag from the number held", () => {
  it("enters a square near its middle, not across its corner", () => {
    const g = bare();
    g.send(g.at(0), LEFT_BUTTON);
    const m = g.at(5);
    g.send({ x: m.x - 0.4 * TS, y: m.y - 0.4 * TS }, LEFT_DRAG);
    expect(g.values()[5]).toBe(0);
    g.send({ x: m.x - 0.2 * TS, y: m.y - 0.2 * TS }, LEFT_DRAG);
    expect(g.values()[5]).toBe(2);
  });
});

describe("a line through empty squares", () => {
  it("is drawn by a drag, undrawn by the same drag, and offers two numbers", () => {
    const g = bare();
    g.drag(5, 6);
    expect(g.moves.at(-1)).toEqual({ join: [5, 6] });
    const lines = () =>
      opsOfKind(g.ops(), "line").filter((l) => l.color === SEQUENCE_ENTRY);
    expect(lines().length).toBeGreaterThan(0);
    g.drag(5, 6);
    expect(g.moves.at(-1)).toEqual({ part: [5, 6] });
    expect(lines()).toEqual([]);
  });

  it("numbers the squares a line out of a number forces, and goes", () => {
    const g = bare();
    g.drag(5, 6);
    g.drag(6, 7);
    const next = game.executeMove(g.board(), { join: [0, 5] });
    expect([next.values[5], next.values[6], next.values[7]]).toEqual([2, 3, 4]);
    expect(joinSlot.of(next).size).toBe(0);
  });

  it("shows what its far end can take, which the right button goes round", () => {
    const g = play("4x4mCde", "1h9f");
    // A line of two steps out of the 9, drawn from its far end, ends on a 7
    // or an 11.
    g.drag(11, 10, 9);
    expect(g.moves).toEqual([{ join: [11, 10] }, { join: [10, 9] }]);
    const corners = opsOfKind(g.ops(), "text").filter(
      (t) => t.text === "7" || t.text === "11",
    );
    expect(corners.map((t) => t.text)).toEqual(["7", "11"]);
    g.right(11);
    expect(g.values()[11]).toBe(7);
  });

  it("is taken away with the square the right button clears", () => {
    const g = bare();
    g.drag(5, 6);
    g.right(5);
    expect(g.moves.at(-1)).toEqual({ set: [5, 0], part: [5, 6] });
    expect(joinSlot.of(g.board()).size).toBe(0);
  });
});

describe("a number dragged from a rim arrow", () => {
  // 16 on the corner arrow of the 6x6 store, pointing along the diagonal.
  const framed = () => play("4x4mFdn", "16F1cBdBdBdG");

  it("is offered along its line and dropped where the drag ends", () => {
    const g = framed();
    g.send(g.at(0), LEFT_BUTTON);
    expect([g.seq().fromArrow, g.seq().select]).toEqual([true, 16]);
    g.send(g.at(14), LEFT_DRAG);
    expect(g.seq().guide).toEqual({ column: 2, row: 2 });
    g.send(g.at(14), LEFT_RELEASE);
    expect(g.moves).toEqual([{ set: [14, 16] }]);
  });

  it("follows a drag off the line, by how far along it the pointer is", () => {
    const g = framed();
    g.send(g.at(0), LEFT_BUTTON);
    g.send(g.at(19), LEFT_DRAG);
    g.send(g.at(19), LEFT_RELEASE);
    expect(g.moves).toEqual([{ set: [14, 16] }]);
  });

  it("is placed by a press on a square of its line", () => {
    const g = framed();
    g.tap(0);
    const lane = opsOfKind(g.ops(), "text").filter((t) => t.color === SEQUENCE_OFFERED);
    expect(lane.length).toBeGreaterThan(1);
    g.tap(14);
    expect(g.moves).toEqual([{ set: [14, 16] }]);
  });
});

describe("the ends of the gaps round a number held", () => {
  it("are marked", () => {
    const g = play("4x4mCde", "1h9f");
    g.tap(0);
    expect(fills(g.ops(), SEQUENCE_TARGET)).toHaveLength(1);
  });
});

describe("a hint step's gesture", () => {
  it("passes over a number that a line fills in with the one before it", () => {
    const g = play("4x4mCde", "1h9f");
    g.drag(5, 6);
    const actions = game.hint.play.gesture?.(
      g.board(),
      g.ui,
      g.ds,
      { set: [5, 2, 6, 3] },
      null as never,
    );
    for (const a of actions ?? []) {
      if (a.kind === "key") g.key(a.code);
      else if (a.kind === "click") {
        g.send(a.at, LEFT_BUTTON);
        g.send(a.at, LEFT_RELEASE);
      }
    }
    expect(g.moves.slice(1)).toEqual([{ set: [5, 2] }]);
    expect([g.values()[5], g.values()[6]]).toEqual([2, 3]);
  });

  it("writes any number into any empty square, whatever is held", () => {
    for (const [cell, n, ...held] of [
      [15, 12],
      [5, 2, 0],
      [10, 12, 9],
      [6, 7, 9],
      // A tap on the 10 just placed after the 9 would turn it to an 8.
      [5, 8, 9, 10],
    ] as const) {
      const g = play("4x4mCde", "1h9f");
      for (const c of held) g.tap(c);
      g.moves.length = 0;
      const actions = game.hint.play.gesture?.(
        g.board(),
        g.ui,
        g.ds,
        { set: [cell, n] },
        null as never,
      );
      for (const a of actions ?? []) {
        if (a.kind === "key") g.key(a.code);
        else if (a.kind === "click") {
          g.send(a.at, LEFT_BUTTON);
          g.send(a.at, LEFT_RELEASE);
        }
      }
      expect(g.moves, `${n} on ${cell}`).toEqual([{ set: [cell, n] }]);
    }
  });
});
