import { describe, expect, it } from "vitest";
import { POSITION_UNREADABLE } from "../contract/played.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { fakeGame } from "../testing/fake-game.ts";
import { Midend } from "./midend.ts";
import { decodeSave, encodeSave, type SaveEnvelope } from "./save.ts";

function driven(game: typeof fakeGame = fakeGame) {
  const d = driveMidend(game);
  const state = () => d.last("game-state-change");
  const timer = () => d.last("timer-change")?.timer ?? null;
  return { m: d.midend, state, timer, last: d.last };
}

describe("save codec", () => {
  it("encodes a UTF-8 JSON envelope with a version field", () => {
    const env: SaveEnvelope = {
      v: 3,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      moves: ["inc"],
      pos: 1,
      timerElapsed: 0,
      cheated: false,
    };
    const round = decodeSave(encodeSave(env));
    expect(round).toEqual(env);
  });

  it("reads each move through the upgrade registered for its type", () => {
    const env: SaveEnvelope = {
      v: 3,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      moves: [{ type: "set", at: 1 }, { type: "set", cell: 2 }, { turn: 3 }, null],
      restarts: [{ at: 3, cheated: false }],
      pos: 4,
      timerElapsed: 0,
      cheated: false,
    };
    const round = decodeSave(encodeSave(env), {
      set: ({ at, ...rest }) =>
        at === undefined ? { at, ...rest } : { ...rest, cell: at },
      "": ({ turn }) => ({ spin: turn }),
    });
    expect(round.moves).toEqual([
      { type: "set", cell: 1 },
      { type: "set", cell: 2 },
      { spin: 3 },
      null,
    ]);
    expect(decodeSave(encodeSave(env))).toEqual(env);
  });

  it("upgrades a v1 save in flight rather than rejecting it", () => {
    // `v: 1` spelled `cheated` as `usedSolve`. A player's existing save is not
    // ours to throw away for a rename, and the whole migration is one key.
    const legacy = {
      v: 1,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      moves: ["inc"],
      pos: 1,
      timerElapsed: 12,
      usedSolve: true,
    };
    const round = decodeSave(encodeBytes(JSON.stringify(legacy)));
    expect(round.v).toBe(3);
    expect(round.cheated).toBe(true);
    // …and nothing else was disturbed on the way through.
    expect(round).toEqual({
      v: 3,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      moves: ["inc"],
      pos: 1,
      timerElapsed: 12,
      cheated: true,
    });
    // The old key is *gone*, not carried alongside as a second name for one fact.
    expect(Object.hasOwn(round, "usedSolve")).toBe(false);
  });

  it("reads a v2 save, which is every save written before a restart was a step", () => {
    const v2 = {
      v: 2,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      moves: ["inc", "inc"],
      pos: 1,
      timerElapsed: 12,
      hinted: true,
      cheated: false,
    };
    expect(decodeSave(encodeBytes(JSON.stringify(v2)))).toEqual({ ...v2, v: 3 });
  });

  it("upgrades a v1 save that also carries the optional fields", () => {
    const legacy = {
      v: 1,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      privDesc: "p3-7",
      moves: [],
      pos: 0,
      timerElapsed: 0,
      usedSolve: false,
      ui: "D2C",
    };
    const round = decodeSave(encodeBytes(JSON.stringify(legacy)));
    expect(round.privDesc).toBe("p3-7");
    expect(round.ui).toBe("D2C");
    expect(round.cheated).toBe(false);
  });

  it("rejects a v1 save whose legacy flag is missing or malformed", () => {
    // The upgrade must not manufacture a `cheated` out of nothing: an absent
    // or non-boolean `usedSolve` still has to fail the envelope check.
    for (const bad of [{}, { usedSolve: "true" }]) {
      const legacy = {
        v: 1,
        puzzleId: "__fake__",
        params: "t3",
        desc: "g3-7",
        moves: [],
        pos: 0,
        timerElapsed: 0,
        ...bad,
      };
      expect(() => decodeSave(encodeBytes(JSON.stringify(legacy)))).toThrow(
        /cannot read this saved game/,
      );
    }
  });

  it("rejects data that is not JSON", () => {
    const garbage = new Uint8Array([0x53, 0x41, 0x56, 0x45, 0x00, 0xff]);
    expect(() => decodeSave(garbage)).toThrow(/not a saved game/);
  });

  it("rejects JSON that is not a save envelope", () => {
    expect(() => decodeSave(encodeBytes('{"hello":1}'))).toThrow(
      /cannot read this saved game/,
    );
  });

  // Every field guard, one corruption at a time. `{"hello":1}` above fails on
  // the *first* check and short-circuits, so without these the other guards
  // would run only on the happy path, and each could be replaced by `true` with
  // the suite still green. This guard is what stands between a corrupt or
  // truncated save and a game state rebuilt from nonsense.
  describe("rejects an envelope with any one field wrong", () => {
    const valid: SaveEnvelope = {
      v: 3,
      puzzleId: "__fake__",
      params: "t3",
      desc: "g3-7",
      privDesc: "g3-0",
      moves: ["inc", null],
      restarts: [{ at: 1, cheated: true }],
      pos: 1,
      timerElapsed: 0,
      cheated: false,
      ui: "u",
    };

    it("accepts the valid envelope these cases are derived from", () => {
      // Otherwise every case below could pass for the wrong reason.
      expect(decodeSave(encodeSave(valid))).toEqual(valid);
    });

    const cases: [name: string, corrupt: Record<string, unknown>][] = [
      // A *future* version, which we cannot read (older ones are upgraded).
      ["v is a version we cannot read", { v: 4 }],
      ["v is a string", { v: "3" }],
      ["v is missing", { v: undefined }],
      ["puzzleId is not a string", { puzzleId: 7 }],
      ["puzzleId is missing", { puzzleId: undefined }],
      ["params is not a string", { params: 3 }],
      ["desc is not a string", { desc: null }],
      ["privDesc is present but not a string", { privDesc: 12 }],
      ["moves is not an array", { moves: "inc" }],
      ["moves is missing", { moves: undefined }],
      ["restarts is not an array", { restarts: { at: 1, cheated: true } }],
      ["a restart is not an object", { restarts: [1] }],
      ["a restart indexes no move", { restarts: [{ at: 2, cheated: true }] }],
      ["a restart's index is not whole", { restarts: [{ at: 0.5, cheated: true }] }],
      ["a restart's index is negative", { restarts: [{ at: -1, cheated: true }] }],
      ["a restart's index is not a number", { restarts: [{ at: "1", cheated: true }] }],
      ["a restart's flag is not a boolean", { restarts: [{ at: 1, cheated: 0 }] }],
      ["pos is not a number", { pos: "1" }],
      ["timerElapsed is not a number", { timerElapsed: null }],
      ["cheated is not a boolean", { cheated: "false" }],
      ["ui is present but not a string", { ui: 0 }],
    ];

    for (const [name, corrupt] of cases) {
      it(name, () => {
        const env = { ...valid, ...corrupt };
        for (const [k, v] of Object.entries(corrupt)) {
          if (v === undefined) delete (env as Record<string, unknown>)[k];
        }
        expect(() => decodeSave(encodeBytes(JSON.stringify(env)))).toThrow(
          /cannot read this saved game/,
        );
      });
    }

    it("accepts the optional fields being absent", () => {
      // `privDesc`, `ui` and `restarts` are additive: a save written before
      // each existed omits it, and most saves still do. Their guards must
      // reject a wrong *type* without rejecting absence.
      const { privDesc: _p, ui: _u, restarts: _r, ...without } = valid;
      expect(decodeSave(encodeSave(without as SaveEnvelope))).toEqual(without);
    });

    it("rejects JSON that is not an object at all", () => {
      for (const text of ["null", "42", '"a string"', "[1,2,3]", "true"]) {
        expect(
          () => decodeSave(encodeBytes(text)),
          `${text} should not decode as an envelope`,
        ).toThrow(/cannot read this saved game/);
      }
    });
  });
});

function encodeBytes(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

describe("Midend save/restore round-trip", () => {
  it("restores identical state, history and redo availability", () => {
    const a = driven();
    a.m.newGame();
    a.m.processInput(0, 0, LEFT_BUTTON); // 1
    a.m.processInput(0, 0, LEFT_BUTTON); // 2
    a.m.processInput(0, 0, LEFT_BUTTON); // 3
    a.m.undo(); // back to 2, redo available
    const saved = a.m.saveGame();
    expect(a.state()).toMatchObject({ currentMove: 2, canRedo: true });

    const b = driven();
    expect(b.m.loadGame(saved)).toBeNull();
    expect(b.m.formatAsText()).toBe("count=2");
    expect(b.state()).toMatchObject({
      currentMove: 2,
      totalMoves: 3,
      canUndo: true,
      canRedo: true,
      status: "ongoing",
    });
    // Redo branch survived the round-trip.
    b.m.redo();
    expect(b.m.formatAsText()).toBe("count=3");
    expect(b.state()?.status).toBe("solved");
  });

  it("round-trips the solved-with-help flag", () => {
    const a = driven();
    a.m.newGame();
    a.m.solve();
    const b = driven();
    expect(b.m.loadGame(a.m.saveGame())).toBeNull();
    expect(b.state()?.status).toBe("solved-with-help");
  });

  // `loadGame` has four ways to say no, each returning a sentence the player
  // reads in a dialog. They are not interchangeable: the difference between
  // "this file is not a save" and "this save is for Galaxies" is the difference
  // between a corrupt file and the wrong one, and only one of those is worth the
  // player retrying.
  //
  // The load must also be *refused*, not half-applied — a game rebuilt from a
  // save that was rejected halfway is the worst of both.
  it.each([
    [
      "data that is not JSON at all",
      () => Uint8Array.from([0x53, 0x41, 0x56, 0x45, 0x00, 0xff]),
      /Could not read save: .*not a saved game/,
    ],
    [
      "JSON that is not a save envelope",
      () => encodeBytes(JSON.stringify({ hello: 1 })),
      /Could not read save: .*cannot read this saved game/,
    ],
    [
      "an envelope whose params no longer decode",
      () =>
        encodeSave({
          v: 3,
          puzzleId: "__fake__",
          params: "not-params",
          desc: "g3-1",
          moves: [],
          pos: 0,
          timerElapsed: 0,
          cheated: false,
        }),
      /Invalid saved parameters: .*bad params/,
    ],
  ])("refuses %s, leaving the running game intact", (_what, bytes, expected) => {
    const a = driven();
    a.m.newGame();
    a.m.processInput(0, 0, LEFT_BUTTON);
    const before = a.m.formatAsText();

    expect(a.m.loadGame(bytes())).toMatch(expected);
    expect(a.m.formatAsText()).toBe(before);
    expect(a.state()).toMatchObject({ currentMove: 1, canUndo: true });
  });

  it("clamps a save's undo position to the history its move log rebuilds", () => {
    // `pos` and `moves` are independent fields of a file that may have been
    // hand-edited, truncated, or written by a future version. Trusting `pos`
    // puts the midend on a history index that does not exist, where `undo`
    // walks backwards through `undefined` states.
    const env: SaveEnvelope = {
      v: 3,
      puzzleId: "__fake__",
      params: "t9",
      desc: "g9-1",
      moves: ["inc", "inc"],
      pos: 99, // two moves replayed, so the real maximum is 2
      timerElapsed: 0,
      cheated: false,
    };
    const b = driven();
    expect(b.m.loadGame(encodeSave(env))).toBeNull();
    expect(b.state()).toMatchObject({ currentMove: 2, totalMoves: 2, canRedo: false });
    expect(b.m.formatAsText()).toBe("count=2");
  });

  it("round-trips the elapsed time", () => {
    // `timerElapsed` is the one field of a save that no move can reconstruct:
    // replaying the log rebuilds the board exactly and the time not at all, so
    // a save that drops it silently gives the player their time back.
    const a = driven();
    a.m.newGame();
    a.m.processInput(0, 0, LEFT_BUTTON); // the timer counts from the first move
    a.m.timer(83);

    const b = driven();
    expect(b.m.loadGame(a.m.saveGame())).toBeNull();
    expect(decodeSave(a.m.saveGame()).timerElapsed).toBe(83);
    expect(b.timer()?.seconds).toBe(83);
  });

  it("refuses a save belonging to a different puzzle", () => {
    const env: SaveEnvelope = {
      v: 3,
      puzzleId: "galaxies",
      params: "t3",
      desc: "g3-1",
      moves: [],
      pos: 0,
      timerElapsed: 0,
      cheated: false,
    };
    const m = new Midend(fakeGame);
    expect(m.loadGame(encodeSave(env))).toMatch(/not "__fake__"/);
  });
});

describe("a save whose log does not play", () => {
  /** A save of a board at 2 of 9 whose log is `moves`. */
  const stuck = (moves: unknown[], more: Partial<SaveEnvelope> = {}): SaveEnvelope => ({
    v: 3,
    puzzleId: "__fake__",
    params: "t9",
    desc: "g9-1",
    moves,
    position: { count: [2] },
    pos: moves.length,
    timerElapsed: 40,
    cheated: true,
    ...more,
  });
  /** A log this build cannot follow to the position. That one whose move throws
   * opens the same way is `old-saves.test.ts`'s, on every game. */
  const BROKEN = ["solve"];
  const opened = (env: SaveEnvelope) => {
    const d = driven();
    expect(d.m.loadGame(encodeSave(env))).toBeNull();
    return d;
  };

  it("opens at the position, with its time and help, no undo, and word of it", () => {
    const d = opened(stuck(BROKEN));
    expect(d.m.formatAsText()).toBe("count=2");
    expect(d.state()).toMatchObject({ totalMoves: 0, begun: true, canUndo: false });
    expect(d.last("undo-lost")).not.toBeNull();
    expect(decodeSave(d.m.saveGame())).toMatchObject({
      timerElapsed: 40,
      cheated: true,
    });
  });

  it("opens at a link's position, begun, with nothing to undo", () => {
    const d = driven();
    expect(d.m.newGameFromId("t9:g9-1", { count: [2] })).toBeNull();
    expect(d.m.formatAsText()).toBe("count=2");
    expect(d.state()).toMatchObject({ totalMoves: 0, begun: true });
    expect(d.last("undo-lost")).toBeNull();
    expect(d.m.playedOn()).toEqual({ count: [2] });
  });

  it("leaves the board in play where a link's position does not read", () => {
    const d = driven();
    expect(d.m.newGameFromId("t9:g9-1", { count: [2] })).toBeNull();
    expect(d.m.newGameFromId("t9:g9-1", { other: [1] })).toBe(POSITION_UNREADABLE);
    expect(d.m.formatAsText()).toBe("count=2");
  });

  it("opens at the position where the log plays and leads elsewhere", () => {
    const d = opened(stuck(["inc"]));
    expect(d.m.formatAsText()).toBe("count=2");
    expect(d.last("undo-lost")).not.toBeNull();
  });

  it("plays the log where it leads to the position, and says nothing", () => {
    const d = opened(stuck(["inc", "inc"]));
    expect(d.state()).toMatchObject({ currentMove: 2, canUndo: true });
    expect(d.last("undo-lost")).toBeNull();
  });

  it("goes on from the position: played on, saved, opened, undone", () => {
    const d = opened(stuck(BROKEN));
    d.m.processInput(0, 0, LEFT_BUTTON);
    const again = opened(decodeSave(d.m.saveGame()));
    expect(again.last("undo-lost")).toBeNull();
    expect(again.m.formatAsText()).toBe("count=3");
    again.m.undo();
    expect(again.m.formatAsText()).toBe("count=2");
    expect(again.state()).toMatchObject({ canUndo: false });
  });

  it("starts over from the board as dealt, which Undo crosses back", () => {
    const d = opened(stuck(BROKEN));
    d.m.restartGame();
    expect(d.m.formatAsText()).toBe("count=0");
    const again = opened(decodeSave(d.m.saveGame()));
    expect(again.m.formatAsText()).toBe("count=0");
    again.m.undo();
    expect(again.m.formatAsText()).toBe("count=2");
  });

  it("is kept as a board played, which Undo at the next brings back", () => {
    const d = opened(stuck(BROKEN));
    d.m.newGame();
    d.m.undo();
    expect(d.m.formatAsText()).toBe("count=2");
  });

  it("is refused where its position does not read either", () => {
    const m = new Midend(fakeGame);
    const env = stuck(BROKEN, { position: { gone: [1] } });
    expect(m.loadGame(encodeSave(env))).toMatch(/^Could not restore this saved game/);
    expect(m.formatAsText()).toBe("count=0");
  });
});
