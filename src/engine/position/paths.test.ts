/**
 * A board of paths, on the `departing` fixture: its game ID, a press anywhere
 * on a path, a path that leaves whole, a blocked one that loses the board, and
 * Solve.
 */

import { describe, expect, it } from "vitest";
import * as departing from "../../generated/engine/testing/fixtures/departing/departing.compiled.ts";
import {
  DESC_MALFORMED,
  DESC_TOO_LONG,
  DESC_TOO_SHORT,
  descBadCharacter,
} from "../contract/desc-error.ts";
import { DRAFT_HINT } from "../contract/game.ts";
import { NO_SOLUTION } from "../contract/solve-failure.ts";
import { CURSOR_RIGHT, CURSOR_SELECT, LEFT_BUTTON } from "../input/pointer.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { statusAt } from "../testing/status-at.ts";
import { decodePosition, encodePosition } from "./desc.ts";
import { positionParts } from "./game.ts";
import { border } from "./render.ts";

const game = positionParts("departing", departing);
const { id } = departing.play;

const started = (desc: string, params: string) =>
  game.newState(game.decodeParams(params), desc);

/** Train 1 is blocked by train 2, whose engine points off the board:
 * `1 1 2`, `. . 2`. */
const BLOCKED = "rRd2D";

const send = (a: number): departing.Move => ({ move: "send", a });

describe("the paths of a planning game's desc", () => {
  it("are read as numbered cells, ways and heads, and written back", () => {
    // A bent train beside a straight one, and a run of empty squares.
    const desc = "rd3L1U3u";
    const { position, board } = started(desc, "4x3");
    expect([...position.train]).toEqual([1, 1, 0, 0, 0, 1, 0, 2, 0, 0, 0, 2]);
    expect([...position.way]).toEqual([4, 2, 0, 0, 0, 3, 0, 1, 0, 0, 0, 1]);
    expect([...position.engine]).toEqual([0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]);
    expect(encodePosition(id, 4, { position, ...board })).toBe(desc);
  });

  it.each([
    ["a path of one cell", "R5", DESC_MALFORMED],
    ["a way to an empty cell", "r5", DESC_MALFORMED],
    ["a way off the top", "uL4", DESC_MALFORMED],
    ["a way off one side, and not round to the other", "2rrR1", DESC_MALFORMED],
    ["two ways to one cell", "rRl3", DESC_MALFORMED],
    ["a loop", "rd1ul1", DESC_MALFORMED],
    ["a run past the end", "rR5", DESC_TOO_LONG],
    ["too few cells", "rR", DESC_TOO_SHORT],
    ["another letter", "rX4", descBadCharacter("X")],
  ])("are refused: %s", (_, desc, error) => {
    expect(decodePosition(id, { w: 3, h: 2 }, desc)).toEqual({ ok: false, error });
  });
});

describe("a path that leaves", () => {
  it("leaves whole, and no other path changes", () => {
    const s = started(BLOCKED, "3x2");
    const after = game.executeMove(s, send(5));
    expect([...after.position.train]).toEqual([1, 1, 0, 0, 0, 0]);
    expect([...after.position.way]).toEqual([4, 4, 0, 0, 0, 0]);
    expect([...after.position.engine]).toEqual([0, 1, 0, 0, 0, 0]);
    expect(game.status(game.executeMove(after, send(1)))).toBe("solved");
    expect([...s.position.train]).toEqual([1, 1, 2, 0, 0, 2]);
  });

  it("does not leave while it is blocked", () => {
    expect(() => game.executeMove(started(BLOCKED, "3x2"), send(1))).toThrow();
  });

  type Change = (p: departing.Position) => departing.Position;
  const without = (layer: Int32Array, ...cells: number[]) =>
    layer.map((v, c) => (cells.includes(c) ? 0 : v));
  it.each<[string, Change]>([
    ["leaves a cell behind", (p) => ({ ...p, train: without(p.train, 5) })],
    ["leaves its ways behind", (p) => ({ ...p, train: without(p.train, 2, 5) })],
    [
      "takes another with it",
      ({ crash, ...p }) => {
        const empty = new Int32Array(p.train.length);
        return { crash, train: empty, way: empty, engine: empty };
      },
    ],
    ["turns a cell of one that stays", (p) => ({ ...p, way: without(p.way, 0) })],
  ])("throws where the rules' move %s", (_, change) => {
    const wrong: typeof departing = {
      ...departing,
      rules: (sp, dealt, variations) => ({
        ...departing.rules(sp, dealt, variations),
        play: change,
      }),
    };
    const on = positionParts("wrong", wrong);
    const s = on.newState(on.decodeParams("3x2"), BLOCKED);
    expect(() => on.executeMove(s, send(5))).toThrow(
      "wrong: send does not take one path whole, or none",
    );
  });
});

describe("a press on a board of paths whose player marks nothing", () => {
  const { waits: _, ...rest } = departing.play;
  const unmarked = positionParts("unmarked", {
    ...departing,
    play: { ...rest, noMistakes: "None can be." },
  });
  const TS = unmarked.preferredTileSize;
  const press = (x: number, y: number) => {
    const s = started(BLOCKED, "3x2");
    const at = {
      x: border(TS) + x * TS + TS / 2,
      y: border(TS) + y * TS + TS / 2,
    };
    return unmarked.interpretMove(
      s,
      unmarked.newUi(s),
      unmarked.newDrawState(s, TS),
      at,
      LEFT_BUTTON,
    );
  };

  it("makes the path's move from any of its cells", () => {
    expect(press(2, 1)).toEqual(send(5));
    expect(press(2, 0)).toEqual(send(5));
  });

  it("makes the other move where that one is not legal", () => {
    expect(press(0, 0)).toEqual({ move: "collide", a: 1 });
    expect(press(1, 0)).toEqual({ move: "collide", a: 1 });
  });

  it("makes none on an empty cell", () => {
    expect(press(0, 1)).toBeNull();
  });
});

describe("Solve on a board of paths", () => {
  const solved = (s: ReturnType<typeof started>) => game.solve?.(s, s);

  it("takes off the paths left, each once it can leave, whatever has left", () => {
    // Each of three trains in a row waits on those to its right.
    const s = started("rRrRrR", "6x1");
    expect(solved(s)).toEqual({
      ok: true,
      move: { line: [send(5), send(3), send(1)] },
    });
    const after = game.executeMove(s, send(5));
    const result = game.solve?.(s, after);
    expect(result).toEqual({ ok: true, move: { line: [send(3), send(1)] } });
    if (!result?.ok) return;
    expect(game.status(game.executeMove(after, result.move))).toBe("solved");
  });

  it("says that a board whose paths cannot all leave has no solution", () => {
    const s = started("rRLlrR2", "4x2");
    expect(solved(s)).toEqual({ ok: false, error: NO_SOLUTION });
    // Nor is there one once the train that can leave has left.
    const after = game.executeMove(s, send(5));
    expect(game.solve?.(s, after)).toEqual({ ok: false, error: NO_SOLUTION });
  });
});

describe("a lost board", () => {
  /** A midend on the blocked board, its cursor on the blocked path. */
  const playing = () => {
    const { solve } = game;
    if (solve === undefined) throw new Error("no Solve");
    const driven = driveMidend({
      ...game,
      solve,
      deal: { finishesByDeduction: () => true },
      newDesc: () => ({ desc: BLOCKED }),
      hint: DRAFT_HINT,
    });
    expect(driven.midend.newGameFromId(`3x2:${BLOCKED}`)).toBeNull();
    driven.midend.size({ w: 1000, h: 1000 });
    return {
      ...driven,
      key: (button: number) => driven.midend.processInput(0, 0, button),
      bar: () => driven.last("status-bar-change")?.statusBarText,
      status: () => driven.last("game-state-change")?.status,
    };
  };

  it("is left by Undo, and the loss is counted once, through Redo and a save", () => {
    const { midend, key, bar, status } = playing();
    key(CURSOR_SELECT);
    key(CURSOR_SELECT);
    expect(status()).toBe("lost");
    expect(bar()).toBe("Moves: 1   Trains left: 2   Crashes: 1");
    // Nothing more can be played on it.
    key(CURSOR_RIGHT);
    key(CURSOR_SELECT);
    expect(bar()).toBe("Moves: 1   Trains left: 2   Crashes: 1");

    midend.undo();
    expect(status()).toBe("ongoing");
    expect(bar()).toBe("Moves: 0   Trains left: 2   Crashes: 1");
    midend.redo();
    expect(status()).toBe("lost");
    expect(bar()).toBe("Moves: 1   Trains left: 2   Crashes: 1");

    const loaded = playing();
    expect(loaded.midend.loadGame(midend.saveGame())).toBeNull();
    expect(loaded.status()).toBe("lost");
    expect(loaded.bar()).toBe("Moves: 1   Trains left: 2   Crashes: 1");
  });

  it("is not counted by a move that does not lose it", () => {
    const s = started(BLOCKED, "3x2");
    expect(statusAt(game, s, game.newUi(s))).toBe("Moves: 0   Trains left: 2");
    expect(statusAt(game, game.executeMove(s, send(5)), game.newUi(s))).toBe(
      "Moves: 1   Trains left: 1",
    );
  });
});
