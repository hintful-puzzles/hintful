import { beforeEach, describe, expect, it, vi } from "vitest";
import { mkhighlightBackground } from "../color/color-mkhighlight.ts";
import { darkValue, token } from "../color/color-token.ts";
import { ColorWord } from "../color/color-word.ts";
import { HINT_RING, HINT_STRIPES } from "../color/palette.ts";
import { DESC_MALFORMED } from "../contract/desc-error.ts";
import { dealGaveUp, difficultyItem } from "../contract/difficulty.ts";
import type { Game, HintStep } from "../contract/game.ts";
import { DRAFT_HINT, narratedStep, UI_UPDATE } from "../contract/game.ts";
import {
  ALREADY_SOLVED,
  DEDUCTION_EXHAUSTED,
  FIX_MISTAKES_FIRST,
  GAME_OVER,
  NO_MOVE_WORTH_MAKING,
} from "../contract/hint-refusal.ts";
import { CELL, mark, phrase, stepMarks, unshaped } from "../contract/hint-words.ts";
import { RetryLimitExceeded } from "../contract/retry-limit.ts";
import { SOLUTION_UNKNOWN } from "../contract/solve-failure.ts";
import type { ChangeNotification, Color, Point } from "../contract/types.ts";
import { endParams } from "../game-id/params.ts";
import { click, drag, key } from "../input/hint-gesture.ts";
import {
  CURSOR_DOWN,
  CURSOR_LEFT,
  CURSOR_RIGHT,
  CURSOR_SELECT,
  CURSOR_UP,
  LEFT_BUTTON,
  LEFT_DRAG,
  LEFT_RELEASE,
  MARK_ALL_BUTTON,
  MOD_CTRL,
  MOD_SHFT,
  newCursor,
  RIGHT_BUTTON,
  RIGHT_DRAG,
  RIGHT_RELEASE,
  stripModifiers,
} from "../input/pointer.ts";
import {
  interpretTargetVerbs,
  squareGrid,
  type TargetVerbs,
} from "../input/target-verb.ts";
import { CallLog } from "../render/call-log.ts";
import { easeOut } from "../render/easing.ts";
import { WIN_FLASH_S, WIN_NONE } from "../render/win-wave.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import {
  type FakeDrawState,
  type FakeMove,
  type FakeState,
  fakeGame,
} from "../testing/fake-game.ts";
import { RecordingDrawing } from "../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../testing/render-scenario.ts";
import { AUTO_SOLVED, AUTO_SOLVER_USED, COMPLETED } from "./completion-status.ts";
import { Midend } from "./midend.ts";
import { SHOW_TIMER_PREF } from "./midend-prefs.ts";
import { decodeSave, encodeSave } from "./save.ts";

function recordingDrawing() {
  const dr = new RecordingDrawing(fakeGame.colors(DEFAULT_BACKGROUND));
  return { dr, ops: dr.ops };
}

/** A fake game that exposes a reference aid over a tiny mutable Ui, for the
 * midend's `referenceTitle`/`getReference`/`selectReference` paths. The
 * fake's other members ignore `ui`, so the widened Ui type is a test-only cast. */
function refGame(): typeof fakeGame {
  type RefUi = { pick: string | null };
  const g = {
    ...fakeGame,
    newUi: (): RefUi => ({ pick: null }),
    reference: {
      title: "Things",
      model: (_s: unknown, ui: RefUi) => ({
        instructions: "Tap a thing.",
        search: false,
        filters: [],
        sections: [
          {
            heading: null,
            items: [
              { key: "a", label: "a", status: "outstanding" as const },
              { key: "b", label: "b", status: "placed" as const },
            ],
          },
        ],
        selected: ui.pick,
        hinted: [],
      }),
      watches: (ui: RefUi) => ui.pick ?? "",
      select: (_s: unknown, ui: RefUi, key: string | null) => {
        if (ui.pick === key) return null;
        ui.pick = key;
        return UI_UPDATE;
      },
    },
  };
  return g as unknown as typeof fakeGame;
}

/**
 * A fake game with a **difficulty**, whose `encodeParams` honors `full` the way
 * every tiered game's does: the short form drops the tier (upstream
 * `encode_params(..., FALSE)`), the full form keeps it. `fakeGame` itself
 * ignores `full`, so it cannot tell the two game IDs apart — and a test that
 * cannot tell them apart is no guard on which one gets recorded.
 */
function tieredGame(): typeof fakeGame {
  type TieredParams = { target: number; diff: number };
  const g = {
    ...fakeGame,
    defaultParams: (): TieredParams => ({ target: 3, diff: 0 }),
    menu: {
      boards: [
        { target: 3, diff: 0 },
        { target: 3, diff: 1 },
      ],
      title: (p: TieredParams) => (p.diff === 0 ? "Easy" : "Hard"),
    },
    encodeParams: (p: TieredParams, full: boolean) =>
      `t${p.target}${full ? `d${p.diff}` : ""}`,
    decodeParams: (s: string): TieredParams => {
      const m = /^t(\d+)(?:d(\d+))?$/.exec(s);
      if (!m) throw new Error(`bad params "${s}"`);
      // No `d` suffix ⇒ the game's default tier, exactly as a real game's
      // decoder does. This is the lossiness the two ids exist to separate.
      return { target: Number(m[1]), diff: m[2] === undefined ? 0 : Number(m[2]) };
    },
    validateParams: (p: TieredParams) =>
      p.target > 0 ? null : "target must be positive",
    newDesc: (p: TieredParams) => ({ desc: `g${p.target}-7` }),
  };
  return g as unknown as typeof fakeGame;
}

/** Drive a fresh midend and record every notification it emits. */
function harness(game: typeof fakeGame = fakeGame) {
  const d = driveMidend(game);
  /** The latest notification of `type`, for a test that needs it to exist. */
  const sent = <T extends ChangeNotification["type"]>(type: T) => {
    const n = d.last(type);
    if (n === null) throw new Error(`the midend sent no ${type}`);
    return n;
  };
  return { ...d, m: d.midend, state: () => d.last("game-state-change"), sent };
}

describe("Midend lifecycle + notifications", () => {
  let h: ReturnType<typeof harness>;
  beforeEach(() => {
    h = harness();
    h.m.newGame();
  });

  it("newGame emits id, params, state, status-bar and timer notifications", () => {
    const types = new Set(h.notes.map((n) => n.type));
    expect(types).toEqual(
      new Set([
        "game-id-change",
        "params-change",
        "game-state-change",
        "status-bar-change",
        "timer-change",
      ]),
    );
  });

  it("a fresh game is at move 0, ongoing, no undo/redo", () => {
    const s = h.state();
    expect(s).toMatchObject({
      status: "ongoing",
      currentMove: 0,
      totalMoves: 0,
      canUndo: false,
      canRedo: false,
    });
  });

  it("names the dealt board by its desc, and hands out no seed", () => {
    const id = h.sent("game-id-change");
    expect(id.currentGameId).toMatch(/^t3:g3-\d+$/);
    // A seed names a board only through the generator, which can change.
    expect(Object.keys(id).sort()).toEqual(["currentGameId", "type"]);
  });
});

describe("Midend repaints on every transition (regression: TS games rendered no moves)", () => {
  let h: ReturnType<typeof harness>;
  beforeEach(() => {
    h = harness();
    h.m.newGame();
  });

  it("a processed move requests a redraw", () => {
    const before = h.redraws();
    expect(h.m.processInput(0, 0, LEFT_BUTTON)).toBe(true);
    expect(h.redraws()).toBeGreaterThan(before);
  });

  it("undo, redo and restart each request a redraw", () => {
    h.m.processInput(0, 0, LEFT_BUTTON);
    let before = h.redraws();
    h.m.undo();
    expect(h.redraws()).toBeGreaterThan(before);
    before = h.redraws();
    h.m.redo();
    expect(h.redraws()).toBeGreaterThan(before);
    before = h.redraws();
    h.m.restartGame();
    expect(h.redraws()).toBeGreaterThan(before);
  });

  it("newGame requests a redraw (deterministic boards may produce the same game ID)", () => {
    const before = h.redraws();
    h.m.newGame();
    expect(h.redraws()).toBeGreaterThan(before);
  });

  it("a non-animated game does not start the animation timer", () => {
    // fakeGame has no animLength/flashLength ⇒ move paints once,
    // no rAF loop requested. The solve timer, the tick's other client, is
    // switched off so this sees only the animation.
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.timerActive()).toBe(false);
  });
});

describe("Midend completion: the status is the position's, the history is the engine's", () => {
  /** The fake game with a win flash, and the tick switched to animation only,
   * so `timerActive` says whether a flash was armed. */
  function flashing() {
    const h = harness(fakeGame);
    h.m.newGame();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    const flashed = (): boolean => {
      const armed = h.timerActive();
      h.m.timer(WIN_FLASH_S); // let any flash run out
      return armed;
    };
    return { h, flashed };
  }
  const inc = (h: ReturnType<typeof harness>) => h.m.processInput(0, 0, LEFT_BUTTON);
  const dec = (h: ReturnType<typeof harness>) => h.m.processInput(0, 0, RIGHT_BUTTON);

  it("flashes on the move that solves the board, and on no other", () => {
    const { h, flashed } = flashing();
    inc(h);
    expect(flashed()).toBe(false);
    inc(h);
    inc(h);
    expect(flashed()).toBe(true);
    h.m.undo();
    expect(flashed()).toBe(false);
    h.m.redo();
    expect(flashed()).toBe(true);
  });

  it("flashes again when a broken solved board is solved again", () => {
    const { h, flashed } = flashing();
    for (let i = 0; i < 3; i++) inc(h);
    flashed();
    dec(h);
    expect(h.state()?.status).toBe("ongoing");
    expect(flashed()).toBe(false);
    // Undoing the break restores the solved board without celebrating it.
    h.m.undo();
    expect(h.state()?.status).toBe("solved");
    expect(flashed()).toBe(false);
    dec(h);
    inc(h);
    expect(h.state()?.status).toBe("solved");
    expect(flashed()).toBe(true);
  });

  it("does not celebrate the Solve command, but does a hand solve after it", () => {
    const { h, flashed } = flashing();
    expect(h.m.solve()).toBeNull();
    expect(h.state()?.status).toBe("solved-with-help");
    expect(flashed()).toBe(false);
    dec(h);
    expect(h.state()?.status).toBe("ongoing");
    inc(h);
    expect(h.state()?.status).toBe("solved-with-help");
    expect(flashed()).toBe(true);
  });

  /** A fake game that notes what each frame's flash said of five positions,
   * won by three presses, with a fresh frame painted per tick. */
  function watching(extra: Partial<typeof fakeGame> = {}) {
    const frames: { lit: boolean[]; time: number }[] = [];
    const h = harness({
      ...fakeGame,
      ...extra,
      redraw: (_dr, _ds, frame) => {
        const { flash } = frame;
        frames.push({
          lit: [0, 1, 2, 3, 4].map((p) => flash.win(p) !== WIN_NONE),
          time: flash.time,
        });
      },
    });
    h.m.newGame();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    const { dr } = recordingDrawing();
    /** Tick `seconds` and paint; what that frame was told. */
    const frame = (seconds: number) => {
      h.m.timer(seconds);
      h.m.redraw(dr);
      return frames[frames.length - 1];
    };
    const win = () => {
      for (let i = 0; i < 3; i++) inc(h);
      h.m.redraw(dr); // the frame that measures the route
    };
    return { h, frame, win };
  }

  it("runs a highlight along the positions the game asked about, then settles", () => {
    const { h, frame, win } = watching();
    win();
    expect(frame(0.01).lit).toEqual([true, false, false, false, false]);
    expect(frame(WIN_FLASH_S / 2).lit[0]).toBe(false);
    expect(frame(0).lit).toContain(true);
    expect(frame(0).time).toBe(0);
    expect(h.timerActive()).toBe(true);
    expect(frame(WIN_FLASH_S / 2).lit).not.toContain(true);
    expect(h.timerActive()).toBe(false);
  });

  it("holds the highlight until the winning move's own animation has ended", () => {
    const { frame, win } = watching({ animLength: () => 1 });
    win();
    expect(frame(0.9).lit).not.toContain(true);
    // The first frame after it measures the route, and the next one lights.
    expect(frame(0.15).lit).not.toContain(true);
    expect(frame(0.05).lit).toEqual([true, false, false, false, false]);
  });

  it("lights every position at once under reduced motion", () => {
    const { h, frame, win } = watching();
    h.m.setReducedMotion(true);
    win();
    expect(frame(0.01).lit).not.toContain(false);
    expect(frame(WIN_FLASH_S).lit).not.toContain(true);
  });

  it("gives way to a flash of the game's own", () => {
    const { frame, win } = watching({ flashLength: () => 0.5 });
    win();
    const told = frame(0.2);
    expect(told.time).toBeCloseTo(0.2);
    expect(told.lit).not.toContain(true);
  });

  it("plays on through an input that changes only the Ui", () => {
    // The release after the winning press is such an input wherever a game
    // tidies its `Ui` on it, and so is a cursor key pressed while it plays.
    const { h, frame, win } = watching({
      interpretMove: (s, ui, ds, p, button) =>
        button === CURSOR_SELECT
          ? UI_UPDATE
          : fakeGame.interpretMove(s, ui, ds, p, button),
    });
    win();
    expect(frame(0.01).lit).toEqual([true, false, false, false, false]);
    expect(h.m.processInput(0, 0, CURSOR_SELECT)).toBe(true);
    expect(h.timerActive()).toBe(true);
    expect(frame(0.01).lit).toEqual([true, false, false, false, false]);
  });

  it("plays on through a hover and a change of reference", () => {
    const { h, frame, win } = watching({
      hover: () => UI_UPDATE,
      reference: {
        title: "Things",
        model: () => {
          throw new Error("not fetched");
        },
        watches: () => "",
        select: () => UI_UPDATE,
      },
    });
    win();
    expect(h.m.processHover({ x: 0, y: 0 })).toBe(true);
    expect(frame(0.01).lit).toEqual([true, false, false, false, false]);
    h.m.selectReference(null);
    expect(h.timerActive()).toBe(true);
    expect(frame(0.01).lit).toEqual([true, false, false, false, false]);
  });

  it("plays on, in its own draw state and Ui, past a frame drawn apart", () => {
    /** What each of the screen's frames was given, and what each frame drawn
     * apart before it was, where `apart`. */
    const played = (apart: boolean) => {
      const frames: { ds: FakeDrawState; shown: boolean; lit: boolean[] }[] = [];
      const h = harness({
        ...fakeGame,
        newUi: () => ({ cursor: newCursor(0, 0, true) }) as unknown as null,
        redraw: (_dr, ds, { ui, flash }) => {
          const { cursor } = ui as unknown as { cursor: { visible: boolean } };
          const lit = [0, 1, 2, 3, 4].map((p) => flash.win(p) !== WIN_NONE);
          frames.push({ ds, shown: cursor.visible, lit });
        },
      });
      h.m.newGame();
      h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
      const { dr } = recordingDrawing();
      const screen: typeof frames = [];
      const aside: typeof frames = [];
      const frame = (seconds: number) => {
        h.m.timer(seconds);
        if (apart) {
          h.m.drawApart(recordingDrawing().dr, "cursor");
          aside.push(frames[frames.length - 1]);
        }
        h.m.redraw(dr);
        screen.push(frames[frames.length - 1]);
      };
      frame(0);
      for (let i = 0; i < 3; i++) inc(h);
      for (const s of [0, 0.01, WIN_FLASH_S / 2, WIN_FLASH_S]) frame(s);
      return { screen, aside, running: h.timerActive() };
    };
    const told = ({ screen, running }: ReturnType<typeof played>) => ({
      frames: screen.map(({ shown, lit }) => ({ shown, lit })),
      running,
    });
    const alone = played(false);
    const beside = played(true);
    expect(alone.screen.some(({ lit }) => lit.includes(true))).toBe(true);
    expect(told(beside)).toEqual(told(alone));
    // One draw state for the whole screen, and none of it lent.
    const own = new Set(beside.screen.map(({ ds }) => ds));
    expect(own.size).toBe(1);
    expect(beside.aside).toHaveLength(beside.screen.length);
    for (const { ds, shown, lit } of beside.aside) {
      expect(own.has(ds)).toBe(false);
      expect(shown).toBe(false);
      expect(lit).not.toContain(true);
    }
  });

  it("finds a cursor that the key just taken hid, and no cursor hidden before it", () => {
    const shown: boolean[] = [];
    const h = harness({
      ...fakeGame,
      newUi: () => ({ cursor: newCursor(0, 0, true) }) as unknown as null,
      interpretMove: (s, ui, ds, p, button) => {
        const { cursor } = ui as unknown as { cursor: { visible: boolean } };
        if (button === CURSOR_SELECT) cursor.visible = false;
        return button === CURSOR_SELECT || button === CURSOR_UP
          ? UI_UPDATE
          : fakeGame.interpretMove(s, ui, ds, p, button);
      },
      redraw: (_dr, _ds, { ui }) => {
        const { cursor } = ui as unknown as { cursor: { visible: boolean } };
        shown.push(cursor.visible);
      },
    });
    h.m.newGame();
    const { dr } = recordingDrawing();
    const drawn = (draw: () => void) => {
      draw();
      return shown.at(-1);
    };
    expect(h.m.keysActIn()).toBe("cursor");
    h.m.processInput(0, 0, CURSOR_SELECT);
    expect(h.m.keysActIn()).toBe("cursor");
    expect(drawn(() => h.m.drawApart(dr, null))).toBe(true);
    expect(drawn(() => h.m.drawApart(dr, "cursor"))).toBe(false);
    // The screen's own cursor stays hidden.
    expect(drawn(() => h.m.redraw(dr))).toBe(false);
    h.m.processInput(0, 0, CURSOR_UP);
    expect(h.m.keysActIn()).toBe(null);
    h.m.newGame();
    h.m.processInput(0, 0, CURSOR_SELECT);
    expect(h.m.keysActIn()).toBe("cursor");
    h.m.newGame();
    expect(h.m.keysActIn()).toBe("cursor");
  });

  it("leaves a move's own animation running under a Ui-only input", () => {
    const times: number[] = [];
    const h = harness({
      ...fakeGame,
      animLength: () => 1,
      interpretMove: (s, ui, ds, p, button) =>
        button === CURSOR_SELECT
          ? UI_UPDATE
          : fakeGame.interpretMove(s, ui, ds, p, button),
      redraw: (_dr, _ds, { animTime }) => {
        times.push(animTime);
      },
    });
    h.m.newGame();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    const { dr } = recordingDrawing();
    inc(h);
    h.m.timer(0.4);
    h.m.processInput(0, 0, CURSOR_SELECT);
    h.m.redraw(dr);
    expect(times.at(-1)).toBeCloseTo(easeOut(0.4));
    expect(h.timerActive()).toBe(true);
  });

  it("hands redraw a move's time eased, ahead of the clock and ending on its length", () => {
    const times: number[] = [];
    const h = harness({
      ...fakeGame,
      animLength: () => 0.5,
      redraw: (_dr, _ds, { animTime }) => {
        times.push(animTime);
      },
    });
    h.m.newGame();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    const { dr } = recordingDrawing();
    inc(h);
    const at = (seconds: number) => {
      h.m.timer(seconds);
      h.m.redraw(dr);
      return times.at(-1);
    };
    const first = at(0.1);
    expect(first).toBeCloseTo(0.5 * easeOut(0.2));
    expect(first).toBeGreaterThan(0.1);
    expect(at(0.2)).toBeCloseTo(0.5 * easeOut(0.6));
    at(0.19);
    expect(times.every((t) => t <= 0.5)).toBe(true);
  });

  it("ends a win flash that the game asked nothing of", () => {
    const h = harness({ ...fakeGame, redraw: () => {} });
    h.m.newGame();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    for (let i = 0; i < 3; i++) inc(h);
    h.m.redraw(recordingDrawing().dr);
    h.m.timer(0.01);
    expect(h.timerActive()).toBe(false);
  });

  it("opens the status bar with the completion words, read off the board now", () => {
    const h = harness();
    h.m.newGame();
    const bar = () => h.sent("status-bar-change").statusBarText;
    expect(bar()).toBe("count 0/3");
    for (let i = 0; i < 3; i++) inc(h);
    expect(bar()).toBe(`${COMPLETED} count 3/3`);
    dec(h);
    expect(bar()).toBe("count 2/3");
    expect(h.m.solve()).toBeNull();
    expect(bar()).toBe(`${AUTO_SOLVED} count 3/3`);
    dec(h);
    expect(bar()).toBe(`${AUTO_SOLVER_USED} count 2/3`);
  });

  it("asks the game for a position's status once, however often it is read", () => {
    const status = vi.fn(fakeGame.status);
    const h = harness({ ...fakeGame, status });
    h.m.newGame();
    inc(h);
    for (let i = 0; i < 20; i++) h.m.timer(0.1);
    h.m.undo();
    h.m.redo();
    // Two positions, each asked about once, and the deal's own look at the
    // board it was handed.
    expect(status).toHaveBeenCalledTimes(3);
  });
});

describe("Midend moves / undo / redo", () => {
  let h: ReturnType<typeof harness>;
  beforeEach(() => {
    h = harness();
    h.m.newGame();
  });

  it("a left click is interpreted as a move and advances history", () => {
    expect(h.m.processInput(0, 0, LEFT_BUTTON)).toBe(true);
    expect(h.state()).toMatchObject({
      currentMove: 1,
      totalMoves: 1,
      canUndo: true,
      canRedo: false,
    });
    expect(h.m.formatAsText()).toBe("count=1");
  });

  it("a non-move input returns false and changes nothing", () => {
    expect(h.m.processInput(0, 0, 0x9999)).toBe(false);
    expect(h.state()).toMatchObject({ currentMove: 0, totalMoves: 0 });
  });

  it("hands a game with no secondary action the left button for the right", () => {
    const seen: number[] = [];
    const h = harness({
      ...fakeGame,
      ignoresSecondaryButton: true,
      interpretMove: (_s, _ui, _ds, _p, button) => {
        seen.push(button);
        return null;
      },
    });
    h.m.newGame();
    // The cursor codes sit just above `RIGHT_RELEASE`: a fold widened into a
    // range would take them too.
    const keys = [CURSOR_UP, CURSOR_DOWN, CURSOR_LEFT, CURSOR_RIGHT, CURSOR_SELECT];
    for (const b of [RIGHT_BUTTON, RIGHT_DRAG, RIGHT_RELEASE, ...keys])
      h.m.processInput(0, 0, b);
    expect(seen).toEqual([LEFT_BUTTON, LEFT_DRAG, LEFT_RELEASE, ...keys]);
  });

  describe("a key the game declines with Shift on it", () => {
    const LOWER = "d".charCodeAt(0);
    const UPPER = "D".charCodeAt(0);
    const TAB = 9;
    /** Takes `d` and `D` bare, reads Shift on Tab itself, and takes an arrow
     * only without Shift. */
    function keyed() {
      const seen: number[] = [];
      const game: typeof fakeGame = {
        ...fakeGame,
        interpretMove: (_s, _ui, _ds, _p, button) => {
          seen.push(button);
          if (button === LOWER || button === UPPER || button === CURSOR_UP)
            return "inc";
          if (stripModifiers(button) === TAB) return button & MOD_SHFT ? "dec" : "inc";
          return null;
        },
      };
      const h = harness(game);
      h.m.newGame();
      return { h, seen };
    }

    it("is offered again without it, so a capital letter is its key", () => {
      const { h, seen } = keyed();
      expect(h.m.processInput(0, 0, UPPER | MOD_SHFT)).toBe(true);
      expect(seen).toEqual([UPPER | MOD_SHFT, UPPER]);
      expect(h.m.formatAsText()).toBe("count=1");
    });

    it("keeps the meaning of a Shift the game reads", () => {
      const { h, seen } = keyed();
      expect(h.m.processInput(0, 0, TAB | MOD_SHFT)).toBe(true);
      expect(seen).toEqual([TAB | MOD_SHFT]);
      expect(h.m.formatAsText()).toBe("count=-1");
    });

    it("stays declined on an arrow, where Shift is a gesture", () => {
      const { h, seen } = keyed();
      expect(h.m.processInput(0, 0, CURSOR_UP | MOD_SHFT)).toBe(false);
      expect(seen).toEqual([CURSOR_UP | MOD_SHFT]);
    });

    it("stays declined when the bare key is declined too", () => {
      const { h, seen } = keyed();
      const other = "q".charCodeAt(0);
      expect(h.m.processInput(0, 0, other | MOD_SHFT)).toBe(false);
      expect(seen).toEqual([other | MOD_SHFT, other]);
    });

    it("keeps Ctrl on the key it offers again", () => {
      const { h, seen } = keyed();
      expect(h.m.processInput(0, 0, UPPER | MOD_SHFT | MOD_CTRL)).toBe(false);
      expect(seen).toEqual([UPPER | MOD_SHFT | MOD_CTRL, UPPER | MOD_CTRL]);
    });
  });

  it("undo after a move restores the prior state (property)", () => {
    for (let i = 0; i < 5; i++) {
      const before = h.m.formatAsText();
      h.m.processInput(0, 0, LEFT_BUTTON);
      h.m.undo();
      expect(h.m.formatAsText()).toBe(before);
      h.m.redo(); // continue from where we were
    }
    expect(h.m.formatAsText()).toBe("count=5");
  });

  it("a move after an undo truncates the redo branch", () => {
    h.m.processInput(0, 0, LEFT_BUTTON); // count=1
    h.m.processInput(0, 0, LEFT_BUTTON); // count=2
    h.m.undo(); // back to count=1, redo available
    expect(h.state()).toMatchObject({ currentMove: 1, canRedo: true });
    h.m.processInput(0, 0, LEFT_BUTTON); // new move from count=1
    expect(h.m.formatAsText()).toBe("count=2");
    expect(h.state()).toMatchObject({
      currentMove: 2,
      totalMoves: 2,
      canRedo: false,
    });
  });

  it("undo/redo at the ends are no-ops", () => {
    h.m.undo();
    expect(h.state()).toMatchObject({ currentMove: 0 });
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.redo();
    expect(h.state()).toMatchObject({ currentMove: 1, totalMoves: 1 });
  });

  it("a drag's moves are one step of Undo and of Redo, and a click beside it its own", () => {
    // The fake counts presses; here each square of a row is a target whose
    // verb counts one, and every square holds the same thing, so a drag
    // across squares counts one a square.
    const verbs: TargetVerbs<FakeState, SweepUi, FakeDrawState, Point, FakeMove> = {
      geometry: squareGrid({ size: () => ({ w: 20, h: 1 }), border: () => 0 }),
      primary: { does: "count it", apply: () => "inc" },
      sweep: { holds: () => 0 },
    };
    type SweepUi = { cursor: ReturnType<typeof newCursor> };
    const game = {
      ...fakeGame,
      newUi: (): SweepUi => ({ cursor: newCursor() }),
      interpretMove: (
        s: FakeState,
        ui: SweepUi,
        ds: FakeDrawState,
        p: Point,
        button: number,
      ) => interpretTargetVerbs(verbs, s, ui, ds, p, button),
    } as unknown as typeof fakeGame;
    h = harness(game);
    h.m.newGame();
    const tile = fakeGame.preferredTileSize;
    const at = (square: number) => square * tile + tile / 2;

    h.m.processInput(at(0), 5, LEFT_BUTTON);
    h.m.processInput(at(0), 5, LEFT_RELEASE);
    h.m.processInput(at(2), 5, LEFT_BUTTON);
    h.m.processInput(at(3), 5, LEFT_DRAG);
    // One event that passed over squares 3, 4 and 5 makes a move for each:
    // a square here never stops holding what the pressed one held, so 3
    // counts again.
    h.m.processInput(at(5), 5, LEFT_DRAG);
    h.m.processInput(at(5), 5, LEFT_RELEASE);
    expect(h.m.formatAsText()).toBe("count=6");

    h.m.undo();
    expect(h.m.formatAsText()).toBe("count=1");
    h.m.redo();
    expect(h.m.formatAsText()).toBe("count=6");
    h.m.undo();
    h.m.undo();
    expect(h.m.formatAsText()).toBe("count=0");
  });

  // Restart as a step of the history is `restart-step.test.ts`.
  it("restartGame shows the board as it started", () => {
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.restartGame();
    expect(h.m.formatAsText()).toBe("count=0");
  });
});

describe("Midend status + solve", () => {
  it("status transitions ongoing → solved by reaching the target", () => {
    const h = harness();
    h.m.newGame(); // default target 3
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.state()?.status).toBe("ongoing");
    h.m.processInput(0, 0, LEFT_BUTTON); // count=3 == target
    expect(h.state()?.status).toBe("solved");
  });

  it("using the solver yields solved-with-help", () => {
    const h = harness();
    h.m.newGame();
    expect(h.m.solve()).toBeNull();
    expect(h.state()?.status).toBe("solved-with-help");
  });

  it("refuses Solve on a finished board itself, without asking the game", () => {
    // Otherwise a game with no check of its own applies its solve move to the
    // player's own win and relabels it as solved with help.
    let asked = 0;
    const h = harness({
      ...fakeGame,
      solve: () => {
        asked++;
        return { ok: true, move: "solve" };
      },
    });
    h.m.newGame();
    for (let i = 0; i < 3; i++) h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.state()?.status).toBe("solved");
    expect(h.m.solve()).toBe(ALREADY_SOLVED);
    expect(asked).toBe(0);
    expect(h.state()?.status).toBe("solved");
  });

  it("refuses Solve on a lost board, without asking the game", () => {
    // No move of Solve's can win a lost board back, so the answer is the one a
    // hint gives there.
    let asked = 0;
    const h = harness({
      ...fakeGame,
      status: (s) => (s.count < 0 ? "lost" : fakeGame.status(s)),
      solve: () => {
        asked++;
        return { ok: true, move: "solve" };
      },
    });
    h.m.newGame();
    h.m.processInput(0, 0, RIGHT_BUTTON);
    expect(h.state()?.status).toBe("lost");
    expect(h.m.solve()).toBe(GAME_OVER);
    expect(asked).toBe(0);
  });

  it("throws on a Solve move that leaves the board unsolved, and keeps no trace of it", () => {
    const h = harness({ ...fakeGame, solve: () => ({ ok: true, move: "inc" }) });
    h.m.newGame();
    expect(() => h.m.solve()).toThrow(/leaves a board whose status is ongoing/);
    expect(h.m.formatAsText()).toBe("count=0");
    expect(h.state()?.canUndo).toBe(false);
  });

  // The refusal a player can actually read. `canHint` is the flag the app hides
  // the button behind, but the midend must still answer correctly when
  // something calls through anyway — a keyboard shortcut, a stale UI, a
  // scripted replay — and answering `undefined` means "done", which would
  // leave the board untouched and the player told it worked.
  it("refuses hints on a draft, whose hint is not written", () => {
    const h = harness({ ...fakeGame, hint: DRAFT_HINT });
    h.m.newGame();
    const before = h.m.formatAsText();
    expect(h.m.hint()).toBe("This game does not support hints");
    expect(h.m.formatAsText()).toBe(before);
    expect(h.state()?.status).toBe("ongoing");
  });
});

describe("Midend params + presets", () => {
  it("getPresets flattens the submenu with encoded params", () => {
    const m = new Midend(fakeGame);
    expect(m.getPresets()).toEqual([
      { title: "Easy", label: "Easy", params: "t2" },
      { title: "Hard", label: "Hard", params: "t9" },
    ]);
  });

  it("setParams validates and rejects bad params", () => {
    const m = new Midend(fakeGame);
    expect(m.setParams("t5")).toBeNull();
    expect(m.getParams()).toBe("t5");
    expect(m.setParams("garbage")).toMatch(/can't be read/);
    expect(m.setParams("t0")).toBe("Target must be positive.");
  });

  it("shows the engine's refusal of a params string as it comes", () => {
    const m = new Midend({
      ...fakeGame,
      decodeParams: (s) => {
        endParams(s, 2);
        return fakeGame.decodeParams(s);
      },
    });
    const sentence = 'The parameters t5q have a "q" where this puzzle reads none.';
    expect(m.setParams("t5q")).toBe(sentence);
    expect(m.newGameFromId("t5q#1")).toBe(sentence);
    expect(m.newGameFromId("t5q:x")).toBe(sentence);
  });

  it("newGameFromId rebuilds from a descriptive id", () => {
    const h = harness();
    h.m.newGame();
    expect(h.m.newGameFromId("t4:g4-7")).toBeNull();
    expect(h.m.getParams()).toBe("t4");
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.m.formatAsText()).toBe("count=1");
  });

  // A game ID is user input — it arrives in a URL, a shared link, or a typed
  // box — and the midend has a separate refusal for each way it can be wrong.
  // The params-decode and params-validate arms are the ones a *plausible* bad
  // link hits (right shape, impossible values), and each returns a string the
  // player reads.
  it.each([
    ["nope", /isn't laid out/, "no separator at all"],
    ["t2:bad!", /isn't laid out/, "a description the game rejects"],
    ["zzz:g3-1", /parameters this puzzle can't read/, "params the game cannot decode"],
    ["t0:g0-1", /Target must be positive/, "params that decode but do not validate"],
  ])("newGameFromId(%s) refuses %s", (id, expected) => {
    const h = harness();
    h.m.newGame();
    const before = h.m.getParams();
    expect(h.m.newGameFromId(id)).toMatch(expected);
    // A refusal leaves the game it refused to replace untouched.
    expect(h.m.getParams()).toBe(before);
  });

  // A save is the other way a desc arrives from outside, and a parser made
  // stricter since it was written must refuse it rather than throw from
  // `newState` (the load used to skip the desc check entirely).
  it("loadGame refuses a save whose desc no longer loads", () => {
    const h = harness();
    expect(h.m.newGameFromId("t4:g4-7")).toBeNull();
    const env = decodeSave(h.m.saveGame());
    const stale = encodeSave({ ...env, desc: "bad!" });
    expect(h.m.newGameFromId("t3:g3-1")).toBeNull();
    expect(h.m.loadGame(stale)).toBe(
      `Could not restore this saved game: ${DESC_MALFORMED}`,
    );
    expect(h.m.getParams()).toBe("t3");
  });

  it("the game id carries the tier, so reopening it keeps the difficulty", () => {
    // One id for showing, sharing, saving and reopening: if it dropped the
    // tier, every reopened tiered puzzle would come back at its default.
    const h = harness(tieredGame());
    expect(h.m.setParams("t3d1")).toBeNull();
    h.m.newGame();
    const id = h.sent("game-id-change").currentGameId;
    expect(id).toMatch(/^t3d1:/);

    const reopened = harness(tieredGame());
    expect(reopened.m.newGameFromId(id)).toBeNull();
    expect(reopened.m.getParams()).toBe("t3d1");

    // Upstream's game IDs leave the tier out, and still open.
    const upstream = harness(tieredGame());
    expect(upstream.m.newGameFromId(id.replace("t3d1:", "t3:"))).toBeNull();
    expect(upstream.m.getParams()).toBe("t3d0");
  });

  it("validates params with full=false when the id carries its own desc", () => {
    // `validate_params(params, full)`'s `full` means "these params are about
    // to GENERATE a board", which is how a game expresses a bound that only
    // generation has — a size whose generator succeeds too rarely to wait for.
    // Upstream midend.c:1956 passes exactly `desc == NULL`. Passing `true` on
    // both arms would make a generation-only bound reject an already-described
    // board, so a game ID shared before a bound was introduced would stop
    // loading, and every game gating a bound on `full` would gate on a constant.
    const boundedGame: typeof fakeGame = {
      ...fakeGame,
      validateParams: (p, full) =>
        p.target <= 0
          ? "target must be positive"
          : full && p.target > 5
            ? "too big to generate"
            : null,
    };
    const h = harness(boundedGame);
    h.m.newGame();

    // Generation arms refuse: the seed form regenerates, so it is bounded...
    expect(h.m.newGameFromId("t9#abc")).toBe("too big to generate");
    // ...as are the explicit params-setting arms.
    expect(h.m.setParams("t9")).toBe("too big to generate");

    // But a descriptive id hands over a finished board: nothing is generated,
    // so the generation-only bound must not apply.
    expect(h.m.newGameFromId("t9:g9-7")).toBeNull();
    expect(h.m.getParams()).toBe("t9");

    // A bound that is NOT generation-only still refuses on the desc arm.
    expect(h.m.newGameFromId("t0:g0-1")).toBe("target must be positive");
  });
});

// The three methods only the worker adapter calls. Each is one line, which is
// exactly why they are easy to break in a refactor of what they delegate to.
describe("Midend palette + teardown (adapter-facing)", () => {
  const withPalette = {
    ...fakeGame,
    colors: (bg: Color) => [bg, token([0, 0, 0], [1, 1, 1]), [0.5, 0.5, 0.5]],
  } as unknown as typeof fakeGame;

  it("getColorPalette hands the game the frontend's background, shifted off the extremes", () => {
    // The background is an *input*: a game derives washes from it (the dark
    // scheme relies on that, passing pure white so `background × 0.9` still
    // works), so swallowing it would silently flatten every derived color. It
    // arrives shifted off pure white/black (`resolvePalette`), so every game
    // paints one board tone; a mid-range color passes through untouched.
    const m = new Midend(withPalette);
    expect(m.getColorPalette([0.2, 0.4, 0.6])[0]).toEqual([0.2, 0.4, 0.6]);
    expect(m.getColorPalette([1, 1, 1])[0]).toEqual(mkhighlightBackground([1, 1, 1]));
    expect(m.getColorPalette([1, 1, 1])[0][0]).toBeLessThan(1);
  });

  it("darkPalette reports only the indices whose token authored a dark value", () => {
    // A token's `dark` is a non-index property, which structured clone drops on
    // the way to the frontend — so it is read off here and sent as plain data.
    // An *absent* index is meaningful: it means "adapt this by calculation",
    // which is what lets the scheme be authored token by token.
    const dark = new Midend(withPalette).darkPalette([1, 1, 1]);
    // Indices 3 and 4 are the ring and stripes inks `resolvePalette` adds
    // after the game's three.
    expect(dark).toEqual({
      1: [1, 1, 1],
      3: [...(darkValue(HINT_RING) ?? [])],
      4: [...(darkValue(HINT_STRIPES) ?? [])],
    });
    expect(Object.hasOwn(dark, "0")).toBe(false);
    expect(Object.hasOwn(dark, "2")).toBe(false);
  });

  it("reports the game's palette scheme, filling in what it left out", () => {
    const plain = new Midend(withPalette).getStaticProperties().paletteScheme;
    expect(plain).toEqual({ board: 0, darkSwaps: [] });
    const declaring: typeof withPalette = {
      ...withPalette,
      paletteScheme: { darkSwaps: [[1, 2]] },
    };
    const declared = new Midend(declaring).getStaticProperties().paletteScheme;
    expect(declared).toEqual({ board: 0, darkSwaps: [[1, 2]] });
  });

  it("delete drops the callbacks so a torn-down midend emits nothing", () => {
    const h = harness();
    h.m.newGame();
    const emitted = h.notes.length;
    h.m.delete();
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.undo();
    expect(h.notes.length).toBe(emitted);
  });
});

describe("Midend.requestKeys forwards Game.requestKeys", () => {
  it("returns [] for a game with no requestKeys hook", () => {
    const m = new Midend(fakeGame);
    expect(m.requestKeys()).toEqual([]);
  });

  it("forwards the hook, called with the params of the board on screen", () => {
    const withKeys: typeof fakeGame = {
      ...fakeGame,
      requestKeys: (p) => [{ button: 49, label: String(p.target) }],
    };
    const m = new Midend(withKeys);
    // defaultParams ⇒ target 3
    expect(m.requestKeys()).toEqual([{ button: 49, label: "3" }]);
    // The keys are the board's: a chosen preset changes them with the board
    // it deals, not before.
    expect(m.setParams("t7")).toBeNull();
    expect(m.requestKeys()).toEqual([{ button: 49, label: "3" }]);
    m.newGame();
    expect(m.requestKeys()).toEqual([{ button: 49, label: "7" }]);
  });
});

describe("Midend timer", () => {
  const readout = (h: ReturnType<typeof harness>) => h.sent("timer-change").timer;
  const inc = (h: ReturnType<typeof harness>) => h.m.processInput(0, 0, LEFT_BUTTON);
  const dec = (h: ReturnType<typeof harness>) => h.m.processInput(0, 0, RIGHT_BUTTON);

  it("is offered, on, in every game as the engine's own preference", () => {
    const h = harness();
    h.m.newGame();
    // The fake game declares no `prefs` at all, and nothing about a clock.
    expect(h.m.getPreferencesConfig().items[SHOW_TIMER_PREF]).toEqual({
      type: "boolean",
      name: "Show timer",
    });
    expect(h.m.getPreferences()[SHOW_TIMER_PREF]).toBe(true);
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
  });

  it("switched off, reports nothing and its tick is inert", () => {
    const h = harness();
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    h.m.newGame();
    dec(h);
    h.m.timer(1.5);
    expect(readout(h)).toBeNull();
    expect(h.timerActive()).toBe(false);
  });

  // `syncTimer` wants the tick when *either* the timer counts or an animation
  // is in flight, and the fake game does not animate — so this is what holds
  // the counting disjunct.
  it("counts from the first move while play is ongoing", () => {
    const h = harness();
    h.m.newGame();
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
    expect(h.timerActive()).toBe(false);
    h.m.timer(5);
    expect(readout(h)?.seconds).toBe(0);

    dec(h);
    expect(h.timerActive()).toBe(true);
    h.m.timer(65.5);
    expect(readout(h)).toEqual({ seconds: 65, assisted: false });
  });

  it("holds while paused and picks up where it stopped", () => {
    const h = harness();
    h.m.newGame();
    dec(h);
    h.m.timer(10);
    h.m.setTimerPaused(true);
    expect(h.timerActive()).toBe(false);
    h.m.timer(100);
    expect(readout(h)?.seconds).toBe(10);
    h.m.setTimerPaused(false);
    h.m.timer(2);
    expect(readout(h)?.seconds).toBe(12);
  });

  // Owner, 2026-10-01: a peek at the solution and then solving it oneself is a
  // use of Hintful the clock follows, so being solved stops it only while the
  // board stays solved.
  it("stops while the board is solved and runs again once it is not", () => {
    const h = harness();
    h.m.newGame();
    for (let i = 0; i < 3; i++) inc(h);
    expect(h.state()?.status).toBe("solved");
    h.m.timer(WIN_FLASH_S); // the win flash keeps the tick, and no longer
    expect(h.timerActive()).toBe(false);
    h.m.timer(30);
    expect(readout(h)?.seconds).toBe(0);

    h.m.undo();
    expect(h.state()?.status).toBe("ongoing");
    expect(h.timerActive()).toBe(true);
    h.m.timer(7);
    expect(readout(h)?.seconds).toBe(7);

    // The peek: Solve, undo it, carry on. The time stays assisted.
    expect(h.m.solve()).toBeNull();
    expect(h.timerActive()).toBe(false);
    h.m.undo();
    expect(h.timerActive()).toBe(true);
    expect(readout(h)).toEqual({ seconds: 7, assisted: true });
  });

  it("ignores the stopped-clock key an older save carries", () => {
    const h = harness();
    h.m.newGame();
    dec(h);
    const env = decodeSave(h.m.saveGame());
    expect("timerStopped" in env).toBe(false);
    const b = harness();
    expect(
      b.m.loadGame(encodeSave({ ...env, timerStopped: true } as typeof env)),
    ).toBeNull();
    expect(b.timerActive()).toBe(true);
  });

  it("says a time was helped once a hint is shown, and a new game resets both", () => {
    const h = harness();
    h.m.newGame();
    dec(h);
    h.m.timer(42);
    expect(h.m.hint()).toBeNull();
    expect(readout(h)).toEqual({ seconds: 42, assisted: true });
    expect(decodeSave(h.m.saveGame()).hinted).toBe(true);

    h.m.newGame();
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
  });

  it("says a time was helped once a check finds a mistake, and not before", () => {
    const h = harness({
      ...fakeGame,
      mistakes: { find: (s) => (s.count < 0 ? ["x"] : []), clear: () => [] },
    });
    h.m.newGame();
    expect(h.m.check()).toEqual({ kind: "sound", mistakesChecked: true });
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
    dec(h);
    expect(h.m.check()).toEqual({ kind: "mistakes", count: 1 });
    expect(readout(h)).toEqual({ seconds: 0, assisted: true });
  });

  it("says a time was helped once its reference is shown, and not before", () => {
    const h = harness(refGame());
    h.m.newGame();
    h.m.selectReference("a");
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
    h.m.getReference();
    expect(readout(h)).toEqual({ seconds: 0, assisted: true });
    h.m.newGame();
    expect(readout(h)).toEqual({ seconds: 0, assisted: false });
  });

  it("waits on a board the game says holds it, and resumes when it no longer does", () => {
    // A Mines death in miniature: below zero the board is "dead" but ongoing.
    const h = harness({
      ...fakeGame,
      deal: { finishesByDeduction: () => true, timerHolds: (s) => s.count < 0 },
    });
    h.m.newGame();
    dec(h);
    h.m.timer(10);
    expect(h.timerActive()).toBe(false);
    expect(readout(h)?.seconds).toBe(0);
    h.m.undo();
    inc(h);
    h.m.timer(4);
    expect(readout(h)?.seconds).toBe(4);
  });

  it("switched off mid-game, stops counting and reports nothing", () => {
    const h = harness();
    h.m.newGame();
    dec(h);
    h.m.setPreferences({ [SHOW_TIMER_PREF]: false });
    expect(readout(h)).toBeNull();
    expect(h.timerActive()).toBe(false);
  });
});

describe("Midend.size rebuilds the drawstate only for a new tile size (regression: ResizeObserver flicker)", () => {
  // `components/view.ts`'s `ResizeController` calls `puzzle.size()` on every
  // element-size change, including CSS transitions and mobile address-bar
  // show/hide. A `size()` with side effects at an unchanged tile size makes
  // everything flicker, so it must not touch drawstate identity or make the
  // next `redraw` repaint its background. A new tile size is different: every
  // cached tile is the wrong size, so it is a new drawstate.
  function midend() {
    const m = new Midend(fakeGame);
    m.newGame();
    return m;
  }

  it("preferredSize is the game's own size at its preferred tile size", () => {
    // The adapter asks for this before any layout exists, so it is the board's
    // natural size — `computeSize(params, preferredTileSize)` and nothing else.
    // Unlike `size()` it has no slot to be corrected against: whatever it
    // answers is what the canvas is first made.
    expect(midend().preferredSize()).toEqual({ w: 3 * 10, h: 10 });

    const bigTiles = new Midend({ ...fakeGame, preferredTileSize: 24 });
    bigTiles.newGame();
    expect(bigTiles.preferredSize()).toEqual({ w: 3 * 24, h: 24 });
  });

  it("expands past the preferred tile size to fill the slot", () => {
    const m = midend();
    const out = m.size({ w: 200, h: 200 });
    // fakeGame.computeSize: w = target(3)*tile, h = tile. Upstream
    // midend_size's binary search picks the largest tile that fits:
    // 3*66 = 198 ≤ 200. The board fills the slot it is given; capping it at
    // N× the preferred size is the `maxScale` setting's job, and it does it
    // by shrinking the slot before we see it.
    expect(out).toEqual({ w: 198, h: 66 });
  });

  it("shrinks below the preferred tile size when the slot is small", () => {
    const m = midend();
    const out = m.size({ w: 15, h: 15 });
    // Largest tile with 3*tile ≤ 15 is 5.
    expect(out).toEqual({ w: 15, h: 5 });
  });

  it("does NOT recreate the drawstate when called repeatedly at the same size", () => {
    const m = midend();
    m.size({ w: 200, h: 200 });
    const ds0 = (m as unknown as { drawState: FakeDrawState }).drawState;
    const instance0 = ds0.instance;

    m.size({ w: 200, h: 200 });
    m.size({ w: 200, h: 200 });
    const ds1 = (m as unknown as { drawState: FakeDrawState }).drawState;
    expect(ds1).toBe(ds0); // same object reference
    expect(ds1.instance).toBe(instance0);
  });

  it("builds a fresh drawstate at the new tile size when the tile size changes", () => {
    const m = midend();
    m.size({ w: 200, h: 200 });
    const ds0 = (m as unknown as { drawState: FakeDrawState }).drawState;
    m.size({ w: 400, h: 400 });
    const ds1 = (m as unknown as { drawState: FakeDrawState }).drawState;
    expect(ds1.instance).not.toBe(ds0.instance);
    expect(ds0.tileSize).toBe(66);
    expect(ds1.tileSize).toBe(133); // 3*133 = 399 ≤ 400
  });

  it("a redraw after a same-tile size() preserves the per-tile cache (no ground laid)", () => {
    const m = midend();
    m.size({ w: 200, h: 200 });

    // First redraw of a fresh drawstate: the midend lays the ground.
    const a = recordingDrawing();
    m.redraw(a.dr);
    expect(a.ops.some((o) => o.op === "rect" && o.color === 0)).toBe(true);

    // A slot that resolves to the same tile (66) is a layout jiggle: the
    // drawstate is preserved, so no ground is laid over the game's pixels.
    m.size({ w: 200, h: 200 });
    m.size({ w: 200, h: 199 });
    const b = recordingDrawing();
    m.redraw(b.dr);
    expect(b.ops.some((o) => o.op === "rect" && o.color === 0)).toBe(false);
  });

  it("a redraw after a new-tile size() paints from scratch", () => {
    const m = midend();
    m.size({ w: 200, h: 200 });
    m.redraw(recordingDrawing().dr);

    m.size({ w: 400, h: 400 });
    const b = recordingDrawing();
    m.redraw(b.dr);
    expect(b.ops.some((o) => o.op === "rect" && o.color === 0)).toBe(true);
  });
});

describe("Midend.canvasCleared invalidates the drawstate (the only real signal)", () => {
  // The adapter calls this from `resizeDrawing`, which is the only
  // path that actually clears the canvas backing store. The next
  // redraw must lay the ground and let the game paint from scratch.
  function midend() {
    const m = new Midend(fakeGame);
    m.newGame();
    m.size({ w: 200, h: 200 });
    const { dr } = recordingDrawing();
    m.redraw(dr); // consumes the fresh drawstate's ground
    return m;
  }

  it("recreates the drawstate (different instance)", () => {
    const m = midend();
    const before = (m as unknown as { drawState: FakeDrawState }).drawState.instance;
    m.canvasCleared();
    const after = (m as unknown as { drawState: FakeDrawState }).drawState.instance;
    expect(after).not.toBe(before);
  });

  it("the next redraw lays the ground again", () => {
    const m = midend();
    // Pre-clear: redraws are cache-suppressed for unchanged state.
    const pre = recordingDrawing();
    m.redraw(pre.dr);
    expect(pre.ops.some((o) => o.op === "rect" && o.color === 0)).toBe(false);

    m.canvasCleared();
    const post = recordingDrawing();
    m.redraw(post.dr);
    expect(post.ops.some((o) => o.op === "rect" && o.color === 0)).toBe(true);
  });

  it("is a no-op without a game (defensive guard)", () => {
    const fresh = new Midend(fakeGame);
    expect(() => fresh.canvasCleared()).not.toThrow();
  });
});

describe("Midend.forceRedraw is canvasCleared + redraw (palette replacement)", () => {
  function midend() {
    const m = new Midend(fakeGame);
    m.newGame();
    m.size({ w: 200, h: 200 });
    const { dr } = recordingDrawing();
    m.redraw(dr);
    return m;
  }

  it("recreates the drawstate and immediately paints", () => {
    const m = midend();
    const before = (m as unknown as { drawState: FakeDrawState }).drawState.instance;
    const { dr, ops } = recordingDrawing();
    m.forceRedraw(dr);
    const after = (m as unknown as { drawState: FakeDrawState }).drawState.instance;
    expect(after).not.toBe(before);
    // The ground is laid as part of the forced redraw.
    expect(ops.some((o) => o.op === "rect" && o.color === 0)).toBe(true);
  });

  it("is a no-op without a game (defensive guard)", () => {
    const fresh = new Midend(fakeGame);
    const { dr, ops } = recordingDrawing();
    expect(() => fresh.forceRedraw(dr)).not.toThrow();
    expect(ops.filter((o) => o.op === "rect").length).toBe(0);
  });
});

describe("The engine lays the ground on a fresh drawstate, and paints nothing else", () => {
  // The fake game paints nothing, so every op recorded here is the engine's.
  function started() {
    const m = new Midend(fakeGame);
    m.newGame();
    return m;
  }
  function drawn(m: ReturnType<typeof started>) {
    const { dr } = recordingDrawing();
    m.redraw(dr);
    return { ops: dr.ops, updates: dr.updates };
  }

  it("the first redraw fills the whole canvas in color 0", () => {
    const m = started();
    const { w, h } = m.size({ w: 200, h: 200 });
    expect(drawn(m)).toEqual({
      ops: [{ op: "rect", x: 0, y: 0, w, h, color: 0, rgb: "rgb(255, 255, 255)" }],
      updates: [{ x: 0, y: 0, w, h }],
    });
  });

  it("a later redraw of the same drawstate emits nothing of the engine's own", () => {
    const m = started();
    m.size({ w: 200, h: 200 });
    drawn(m);
    expect(drawn(m)).toEqual({ ops: [], updates: [] });
  });
});

describe("Midend newGame requests a redraw (deterministic boards may produce the same game ID)", () => {
  it("newGame requests a redraw even when the game ID is unchanged", () => {
    const h = harness();
    h.m.newGame();
    // Deterministic boards (e.g. English Pegs) produce the same
    // desc every time, so the app's reactive flow may not detect a
    // game-id-change. The midend must request a redraw to ensure
    // the canvas repaints after a new game.
    expect(h.redraws()).toBeGreaterThan(0);
    const types = new Set(h.notes.map((n) => n.type));
    expect(types).toContain("game-id-change");
  });
});

describe("Midend: a generator that gives up is an answer, not a fault", () => {
  /** fakeGame, except that a target of 7 has no board. */
  const rare: typeof fakeGame = {
    ...fakeGame,
    newDesc: (p, rng) => {
      if (p.target === 7) throw new RetryLimitExceeded("fake: generation", 10);
      return fakeGame.newDesc(p, rng);
    },
  };

  it("keeps the board on screen and the type it was dealt at", () => {
    const { m, sent } = harness(rare);
    const board = () => sent("game-id-change").currentGameId;
    expect(m.setParams("t4")).toBeNull();
    expect(m.newGame()).toBeNull();
    const dealt = board();
    expect(dealt.startsWith("t4:")).toBe(true);

    expect(m.setParams("t7")).toBeNull();
    expect(m.newGame()).toBe(dealGaveUp(null));
    expect(board()).toBe(dealt);
    expect(m.getParams()).toBe("t4");
    // And the next deal is at the type that works.
    expect(m.newGame()).toBeNull();
  });

  it("answers a seed id the same way", () => {
    const { m, sent } = harness(rare);
    m.newGame();
    const dealt = sent("game-id-change").currentGameId;
    expect(m.newGameFromId("t7#any")).toBe(dealGaveUp(null));
    expect(sent("game-id-change").currentGameId).toBe(dealt);
  });

  it("lets any other error through", () => {
    const m = new Midend({
      ...fakeGame,
      newDesc: () => {
        throw new Error("a bug");
      },
    });
    expect(() => m.newGame()).toThrow("a bug");
  });

  it("names the tier where the game has one", () => {
    expect(dealGaveUp("Tricky")).toBe(
      "No Tricky puzzle of this type was found. It may be too rare to deal, or there may be none: try again, or choose another type.",
    );
  });
});

/** fakeGame with a counting `hint` so tests can assert how many times
 * a plan was (re)computed. */
describe("Midend: deduction runs out only on an Unreasonable tier", () => {
  /** {@link tieredGame} with `Easy · Unreasonable` tiers and a hint that has
   * run out of deduction on every board. */
  function exhaustedGame(): typeof fakeGame {
    type TieredParams = { target: number; diff: number };
    const tiered = tieredGame() as unknown as Game<
      TieredParams,
      unknown,
      unknown,
      unknown,
      unknown
    >;
    const g: typeof tiered = {
      ...tiered,
      paramConfig: [difficultyItem<TieredParams>(["Easy", "Unreasonable"], "diff")],
      // A solver that finishes what the hint cannot: the board loads at any
      // tier (`loadDesc`), and the hint still runs out.
      deal: { tiers: { solveAtCap: () => "solved" } },
      hint: { ...tiered.hint, plan: () => ({ ok: false, error: DEDUCTION_EXHAUSTED }) },
    };
    return g as unknown as typeof fakeGame;
  }

  it("an Unreasonable board gets the refusal, and applying it shows the answer", () => {
    const h = harness(exhaustedGame());
    expect(h.m.newGameFromId("t3d1:g3-7")).toBeNull();
    expect(h.m.hint()).toBe(DEDUCTION_EXHAUSTED);
    // The fake game has no element to reveal, so the answer comes whole.
    expect(h.m.hintWayForward()).toBe("solve");
    expect(h.m.executeHint()).toBeNull();
    expect(h.m.hint()).toBe(ALREADY_SOLVED);
  });

  it("a board on any other tier is a defect, thrown with the id to reopen it", () => {
    const h = harness(exhaustedGame());
    expect(h.m.newGameFromId("t3d0:g3-7")).toBeNull();
    expect(() => h.m.hint()).toThrow(
      "__fake__: the hint ran out of deduction at move 0, but the board's tier, Easy, does not allow trial and error (t3d0:g3-7)",
    );
    expect(() => h.m.executeHint()).toThrow(/tier, Easy,/);
  });

  it("a game with no tiers has none that allows trial and error", () => {
    const h = harness({
      ...fakeGame,
      hint: {
        ...fakeGame.hint,
        plan: () => ({ ok: false, error: DEDUCTION_EXHAUSTED }),
      },
    });
    h.m.newGame();
    expect(() => h.m.hint()).toThrow(
      /the game has no tier that allows trial and error/,
    );
  });
});

describe("Midend: a board carries the tier it needs", () => {
  /** {@link tieredGame} with `Easy · Normal · Hard` tiers, whose desc `g3-<n>`
   * names the lowest tier that solves it. */
  function gradedGame(): typeof fakeGame {
    type TieredParams = { target: number; diff: number };
    const tiered = tieredGame() as unknown as Game<
      TieredParams,
      unknown,
      unknown,
      unknown,
      unknown
    >;
    const g: typeof tiered = {
      ...tiered,
      paramConfig: [difficultyItem<TieredParams>(["Easy", "Normal", "Hard"], "diff")],
      deal: {
        tiers: {
          solveAtCap: (_p, desc, cap) =>
            cap >= Number(desc.split("-")[1]) ? "solved" : "unsolved",
        },
      },
    };
    return g as unknown as typeof fakeGame;
  }
  const gameId = (h: ReturnType<typeof harness>) =>
    h.sent("game-id-change").currentGameId;

  it("an id pinning a tier below the board's is raised to the tier it needs", () => {
    // What a build that mislabeled a board left in the remembered id.
    const h = harness(gradedGame());
    expect(h.m.newGameFromId("t3d0:g3-1")).toBeNull();
    expect(h.m.getParams()).toBe("t3d1");
    expect(gameId(h)).toBe("t3d1:g3-1");
  });

  it("an id pinning a tier the board solves at keeps it, even above the one it needs", () => {
    const h = harness(gradedGame());
    expect(h.m.newGameFromId("t3d2:g3-1")).toBeNull();
    expect(h.m.getParams()).toBe("t3d2");
  });

  it("a save pinning a tier below the board's is raised on load", () => {
    const h = harness(gradedGame());
    const stale = encodeSave({
      v: 3,
      puzzleId: fakeGame.id,
      params: "t3d0",
      desc: "g3-2",
      moves: [],
      pos: 0,
      timerElapsed: 0,
      cheated: false,
    });
    expect(h.m.loadGame(stale)).toBeNull();
    expect(h.m.getParams()).toBe("t3d2");
    expect(decodeSave(h.m.saveGame()).params).toBe("t3d2");
  });

  it("choosing a type changes the next board, never the one on screen", () => {
    // The type menu sets the params and then deals; anything that reads the
    // board in between — an autosave, a restart, an id — must still see the
    // board's own tier, or it records the board at one it was never dealt at.
    const h = harness(gradedGame());
    expect(h.m.newGameFromId("t3d1:g3-1")).toBeNull();
    expect(h.m.setParams("t3d0")).toBeNull();
    expect(h.m.getParams()).toBe("t3d0");
    expect(decodeSave(h.m.saveGame()).params).toBe("t3d1");
    h.m.restartGame();
    expect(gameId(h)).toBe("t3d1:g3-1");
    // And the next board is dealt at what was chosen.
    h.m.newGame();
    expect(gameId(h)).toMatch(/^t3d0:/);
  });
});

/** `fakeGame`, or `game`, with parts of its hint replaced. */
function withHint(
  hint: Partial<(typeof fakeGame)["hint"]>,
  game: typeof fakeGame = fakeGame,
): typeof fakeGame {
  return { ...game, hint: { ...game.hint, ...hint } };
}

function countingHintGame(): { game: typeof fakeGame; hintCalls: () => number } {
  let calls = 0;
  const game: typeof fakeGame = {
    ...fakeGame,
    hint: {
      ...fakeGame.hint,
      plan: (s) => {
        calls += 1;
        return fakeGame.hint.plan(s);
      },
    },
  };
  return { game, hintCalls: () => calls };
}

describe("Midend hint plan lifecycle", () => {
  let h: ReturnType<typeof harness>;
  const explanation = () => h.sent("status-bar-change").activeHintExplanation;

  beforeEach(() => {
    h = harness();
    h.m.newGame(); // default target 3 ⇒ a 3-step plan from count 0
  });

  it("hint() stores a plan and displays its first step", () => {
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 1");
  });

  it("sends a step's words in both schemes, for the screen to show the one in force", () => {
    const word = new ColorWord("yellow", "brown");
    h = harness({
      ...fakeGame,
      hint: {
        ...fakeGame.hint,
        plan: (s) => {
          const r = fakeGame.hint.plan(s);
          if (!r.ok) return r;
          const words = unshaped(phrase`Fill it with ${word}.`, "bare");
          return {
            ok: true,
            steps: r.steps.map((st) => narratedStep({ ...st, words })),
          };
        },
      },
    });
    h.m.newGame();
    h.m.hint();
    expect(h.sent("status-bar-change").activeHintExplanation).toBe(
      "Fill it with yellow.",
    );
    expect(h.sent("status-bar-change").activeHintSpans?.dark).toEqual([
      { text: "Fill it with brown.", ref: null },
    ]);
  });

  /** `fakeGame` whose every step outlines (0,0) and rings (1,0), and whose
   * redraw records the step it is handed. */
  function twoMarkGame(
    said = phrase`From ${mark.as("outline", CELL, [{ x: 0, y: 0 }], "the left cell")}, fill ${mark.as("ring", CELL, [{ x: 1, y: 0 }], "the right one")}.`,
  ) {
    const drawn: (HintStep<FakeMove> | null)[] = [];
    const game: typeof fakeGame = {
      ...fakeGame,
      hint: {
        ...fakeGame.hint,
        plan: (s) => {
          const r = fakeGame.hint.plan(s);
          if (!r.ok) return r;
          const words = unshaped(said, "evident");
          return {
            ok: true,
            steps: r.steps.map((st) => narratedStep({ ...st, words })),
          };
        },
      },
      redraw: (...args) => {
        drawn.push(args[2].hint ?? null);
      },
    };
    return { game, drawn: () => drawn[drawn.length - 1] };
  }

  it("draws a step without a hidden reference's marks, and every other mark", () => {
    const g = twoMarkGame();
    h = harness(g.game);
    h.m.newGame();
    h.m.hint();
    expect(h.sent("status-bar-change").activeHintSpans?.light).toEqual([
      { text: "From ", ref: null },
      { text: "the left cell", ref: 0 },
      { text: ", fill ", ref: null },
      { text: "the right one", ref: 1 },
      { text: ".", ref: null },
    ]);
    const redraws = h.redraws();
    h.m.hideHintReference(1);
    expect(h.redraws()).toBeGreaterThan(redraws);
    h.m.redraw(recordingDrawing().dr);
    const marks = stepMarks(g.drawn());
    expect(marks.of("ring", CELL)).toEqual([]);
    expect(marks.of("outline", CELL)).toEqual([{ x: 0, y: 0 }]);
    expect(g.drawn()?.explanation).toBe("From the left cell, fill the right one.");
    h.m.hideHintReference(null);
    h.m.redraw(recordingDrawing().dr);
    expect(stepMarks(g.drawn()).of("ring", CELL)).toEqual([{ x: 1, y: 0 }]);
  });

  it("hides a reference's marks where another reference names them too", () => {
    // Tracks: "No track here … so this must carry track", both the one cell.
    const ring = () => mark.as("ring", CELL, [{ x: 1, y: 0 }], "here");
    const g = twoMarkGame(
      phrase`None ${ring()}, by ${mark.as("outline", CELL, [{ x: 0, y: 0 }], "the left cell")}, so fill ${ring()}.`,
    );
    h = harness(g.game);
    h.m.newGame();
    h.m.hint();
    h.m.hideHintReference(0);
    h.m.redraw(recordingDrawing().dr);
    const marks = stepMarks(g.drawn());
    expect(marks.of("ring", CELL)).toEqual([]);
    expect(marks.of("outline", CELL)).toEqual([{ x: 0, y: 0 }]);
  });

  it("sends the marks a move on track narrowed, under the same words", () => {
    // Tents: grass on one ringed square keeps "every ringed square must be
    // grass" and loses that ring; the screen measures the marks it overlays by
    // what is sent here.
    const g = twoMarkGame(
      phrase`From ${mark.as("outline", CELL, [{ x: 0, y: 0 }], "the left cell")}, fill ${mark.as(
        "ring",
        CELL,
        [
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
        "the right ones",
      )}.`,
    );
    h = harness({
      ...g.game,
      hint: {
        ...g.game.hint,
        keepTrack: (_m, step) => {
          step.words = step.words?.narrow(
            (role, _kind, key) => role !== "ring" || key !== "1,0",
          );
          return "onTrack";
        },
      },
    });
    h.m.newGame();
    h.m.hint();
    const before = h.sent("status-bar-change");
    expect(before.activeHintMarks).toEqual([
      "outline|cell|0,0",
      "ring|cell|1,0 ring|cell|2,0",
    ]);
    h.m.processInput(0, 0, LEFT_BUTTON);
    const after = h.sent("status-bar-change");
    expect(after.activeHintSpans).toEqual(before.activeHintSpans);
    expect(after.activeHintMarks).toEqual(["outline|cell|0,0", "ring|cell|2,0"]);
  });

  it("says which marks a move carries off or takes down, until it lands", () => {
    const at = (x: number) => ({ x, y: 0 });
    const g = twoMarkGame(
      phrase`From ${mark.as("outline", CELL, [at(0)], "the left cell")}, by ${mark.as("stripes", CELL, [at(2)], "the row")}, fill ${mark.as("ring", CELL, [at(1)], "the right one")}.`,
    );
    h = harness({
      ...g.game,
      animLength: () => 1,
      flashLength: () => 3,
      redraw: (dr, _ds, { hint, prev, animTime }) => {
        const marks = stepMarks(hint);
        const box = { x: 0, y: 0, w: 9, h: 9 };
        // Stays, rides, and is taken down while the move plays.
        if (marks.of("outline", CELL).length > 0) dr.drawRect(box, 0);
        if (marks.of("ring", CELL).length > 0)
          dr.drawRect({ ...box, x: 10 * animTime }, 0);
        // As a rect the canvas paints nothing for, which is no mark.
        if (marks.of("stripes", CELL).length > 0)
          dr.drawRect(prev ? { ...box, w: 0 } : box, 1);
      },
    });
    const moved = () => h.sent("status-bar-change").movedMarks;
    h.m.newGame();
    h.m.hint();
    expect(moved()).toEqual([]);
    h.m.executeHint();
    expect(moved()).toEqual([1, 2]);
    h.m.timer(1.1); // landed, its flash still to play
    expect(moved()).toEqual([]);
  });

  it("says whose each call is, of the frame it draws next in a move", () => {
    const g = twoMarkGame(
      phrase`Fill ${mark.as("ring", CELL, [{ x: 1, y: 0 }], "the left one")} from ${mark.as("outline", CELL, [{ x: 0, y: 0 }], "the right one")}.`,
    );
    h = harness({
      ...g.game,
      animLength: () => 1,
      redraw: (dr, _ds, { hint, animTime }) => {
        const marks = stepMarks(hint);
        const at = (y: number) => ({ x: 10 * animTime, y, w: 9, h: 9 });
        dr.drawRect({ x: 0, y: 0, w: 9, h: 9 }, 1);
        // Each mark has a rect of its own, then one both draw alike.
        (["ring", "outline"] as const).forEach((role, i) => {
          if (marks.of(role, CELL).length === 0) return;
          dr.drawRect(at(10 * i), 0);
          dr.drawRect(at(50), 0);
        });
      },
    });
    h.m.newGame();
    h.m.hint();
    h.m.executeHint();
    expect(h.m.movedMarks()).toEqual([0, 1]);
    h.m.timer(0.5);
    const frame = new CallLog();
    h.m.redraw(frame);
    const [first, both, second] = frame.calls.slice(-4);
    expect(h.m.markCalls([0])).toEqual(
      new Map([
        [first, [0]],
        [both, [0, null]],
      ]),
    );
    expect(h.m.markCalls([1])).toEqual(
      new Map([
        [second, [1]],
        [both, [null, 1]],
      ]),
    );
  });

  it("draws a board whole once to say it, however many marks the step has", () => {
    const g = twoMarkGame();
    let whole = 0;
    let kept = 0;
    h = harness({
      ...g.game,
      animLength: () => 1,
      newDrawState: () => ({ marks: "" }) as never,
      redraw: (dr, ds, { hint }) => {
        const cache = ds as unknown as { marks: string };
        const marks = stepMarks(hint);
        const now = `${marks.of("ring", CELL).length},${marks.of("outline", CELL).length}`;
        if (cache.marks === "") whole++;
        else if (cache.marks === now) return;
        cache.marks = now;
        kept++;
        for (const role of ["ring", "outline"] as const)
          if (marks.of(role, CELL).length > 0)
            dr.drawText(
              { x: 0, y: 0 },
              { align: "left", baseline: "alphabetic", fontType: "fixed", size: 9 },
              0,
              role,
            );
      },
    });
    h.m.newGame();
    h.m.hint();
    whole = kept = 0;
    h.m.executeHint();
    expect(h.sent("status-bar-change").movedMarks).toEqual([]);
    expect(whole).toBe(1);
    // The whole board once, then each of the two marks left out and put back,
    // at both points; the second point's frame changes no mark, so it draws
    // nothing again.
    expect(kept).toBe(1 + 2 * 2 * 2);
  });

  it("says a move has landed when the step shown stays", () => {
    const g = twoMarkGame();
    h = harness({
      ...g.game,
      hint: { ...g.game.hint, keepTrack: () => "onTrack" },
      animLength: () => 1,
      redraw: (dr, _ds, { animTime }) => {
        dr.drawRect({ x: 10 * animTime, y: 0, w: 9, h: 9 }, 0);
      },
    });
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.sent("status-bar-change").movedMarks).toEqual([0, 1]);
    h.m.timer(1.1);
    expect(h.sent("status-bar-change").activeHintSpans).toBeDefined();
    expect(h.sent("status-bar-change").movedMarks).toEqual([]);
  });

  it("ends a hidden reference with the step it was set on", () => {
    const g = twoMarkGame();
    h = harness(g.game);
    h.m.newGame();
    h.m.hint();
    h.m.hideHintReference(1);
    h.m.processInput(0, 0, LEFT_BUTTON); // completes the step
    h.m.hint();
    h.m.redraw(recordingDrawing().dr);
    expect(stepMarks(g.drawn()).of("ring", CELL)).toEqual([{ x: 1, y: 0 }]);
  });

  it("hint() on a solved game returns an error", () => {
    h.m.solve(); // jumps to solved
    expect(h.m.hint()).toBe(ALREADY_SOLVED);
  });

  it("completing a step manually hides the hint; the next hint() shows the advanced step (no recompute)", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    expect(explanation()).toBe("Increment the counter to 1");
    // One hint per request: the follow-up step is not presented unasked.
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(explanation()).toBeUndefined();
    // Asking again re-displays from the stored plan instantly.
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 2");
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(explanation()).toBeUndefined();
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 3");
    expect(c.hintCalls()).toBe(1);
  });

  /** `fakeGame` with the plan's second step flagged as a leg of the first's
   * journey. */
  function journeyGame() {
    const c = countingHintGame();
    const game: typeof fakeGame = {
      ...c.game,
      hint: {
        ...c.game.hint,
        plan: (s) => {
          const base = c.game.hint.plan(s);
          if (!base.ok) return base;
          return {
            ok: true as const,
            steps: base.steps.map((step, i) =>
              i === 1 ? { ...step, continuesPrevious: true } : step,
            ),
          };
        },
      },
    };
    return { game, hintCalls: c.hintCalls };
  }

  it("a journey's next leg waits to be asked for, like any step", () => {
    // A sentence appears only when the player asks for one. Completing a
    // leg by hand hides the hint, whatever the next step is flagged as.
    const c = journeyGame();
    h = harness(c.game);
    h.m.newGame(); // target 3 ⇒ steps 1,2,3; step 2 continues step 1
    h.m.hint();
    expect(explanation()).toBe("Increment the counter to 1");
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(explanation()).toBeUndefined();
    expect(h.m.activeHintStep()).toBeNull();
    // Asked for, the leg is shown from the kept plan.
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 2");
    expect(c.hintCalls()).toBe(1);
  });

  it("a hint applied and then a move made by hand shows nothing unasked", () => {
    // The Hint button's apply leaves the plan stored and hidden. The player's
    // own next move, where it is the plan's too, must leave it hidden: the
    // step after it continues a journey here, which once brought it back.
    const c = journeyGame();
    const game: typeof fakeGame = {
      ...c.game,
      hint: {
        ...c.game.hint,
        plan: (s) => {
          const base = c.game.hint.plan(s);
          if (!base.ok) return base;
          return {
            ok: true as const,
            steps: base.steps.map((step, i) =>
              i === 2 ? { ...step, continuesPrevious: true } : step,
            ),
          };
        },
      },
    };
    h = harness(game);
    h.m.newGame(); // target 3 ⇒ steps 2 and 3 both continue step 1
    expect(h.m.executeHint(true)).toBeNull();
    expect(h.m.activeHintStep()).toBeNull();
    h.m.processInput(0, 0, LEFT_BUTTON); // the plan's step 2, by hand
    expect(h.m.formatAsText()).toBe("count=2");
    expect(h.m.activeHintStep()).toBeNull();
    expect(explanation()).toBeUndefined();
  });

  it("a hidden plan keeps tracking moves: completions advance it silently", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    // Two on-plan moves with no hint request in between: the stored
    // plan advances past both while hidden.
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(explanation()).toBeUndefined();
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 3");
    expect(c.hintCalls()).toBe(1);
  });

  it("a hidden plan is still dropped by an off-plan move", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, LEFT_BUTTON); // completes step 1, hides
    h.m.processInput(0, 0, RIGHT_BUTTON); // off-plan ⇒ plan dropped
    expect(h.m.hint()).toBeNull();
    expect(c.hintCalls()).toBe(2); // recomputed from the new state
  });

  it("hint() while a plan is active is a refresh, not a recompute or advance", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    expect(h.m.hint()).toBeNull();
    expect(h.m.hint()).toBeNull();
    expect(explanation()).toBe("Increment the counter to 1");
    expect(c.hintCalls()).toBe(1);
  });

  it("an off-plan move drops the plan", () => {
    h.m.hint();
    expect(explanation()).toBe("Increment the counter to 1");
    h.m.processInput(0, 0, RIGHT_BUTTON); // "dec" ⇒ verdict "off"
    expect(explanation()).toBeUndefined();
  });

  it("the next hint request after invalidation recomputes from the new state", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, RIGHT_BUTTON); // drops the plan (count now -1)
    expect(h.m.hint()).toBeNull();
    expect(c.hintCalls()).toBe(2);
    expect(explanation()).toBe("Increment the counter to 0");
  });

  it("an onTrack move keeps the current step displayed", () => {
    h = harness(withHint({ keepTrack: () => "onTrack" }));
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(explanation()).toBe("Increment the counter to 1");
  });

  it("an onTrack move leaves a hidden step hidden", () => {
    // Part of a step made by hand after the plan was put away (Ascent: one
    // number of a whole run) is still the player's own move.
    h = harness(
      withHint({
        keepTrack: (_m, _step, s) => (s.count === 0 ? "completed" : "onTrack"),
      }),
    );
    h.m.newGame();
    expect(h.m.executeHint(true)).toBeNull(); // step 1 applied, plan hidden
    h.m.processInput(0, 0, LEFT_BUTTON); // on track for step 2
    expect(h.m.activeHintStep()).toBeNull();
    expect(explanation()).toBeUndefined();
  });

  it("following the plan to the end clears it (exhaustion + solved)", () => {
    h.m.hint();
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.processInput(0, 0, LEFT_BUTTON); // completes the last step
    expect(h.state()?.status).toBe("solved");
    expect(explanation()).toBeUndefined();
  });

  it("a game returning an empty plan is rejected", () => {
    h = harness(withHint({ plan: () => ({ ok: true, steps: [] }) }));
    h.m.newGame();
    expect(h.m.hint()).toBe("Game returned an empty hint plan");
    expect(explanation()).toBeUndefined();
  });

  it("undo clears the active plan", () => {
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.hint();
    h.m.undo();
    expect(explanation()).toBeUndefined();
  });

  it("redo clears the active plan", () => {
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.undo();
    h.m.hint();
    h.m.redo();
    expect(explanation()).toBeUndefined();
  });

  it("newGame clears the active plan", () => {
    h.m.hint();
    h.m.newGame();
    expect(explanation()).toBeUndefined();
  });

  it("restartGame clears the active plan", () => {
    h.m.processInput(0, 0, LEFT_BUTTON);
    h.m.hint();
    h.m.restartGame();
    expect(explanation()).toBeUndefined();
  });

  it("solve() clears the active plan", () => {
    h.m.hint();
    h.m.solve();
    expect(explanation()).toBeUndefined();
  });

  it("canHint is true when the game implements hint()", () => {
    const props = h.m.getStaticProperties();
    expect(props.canHint).toBe(true);
  });

  it("wantsStatusbar comes from having statusbarText", () => {
    const full = new Midend(fakeGame).getStaticProperties();
    expect(full.wantsStatusbar).toBe(true);
    const none = new Midend({
      ...fakeGame,
      statusbarText: undefined,
    }).getStaticProperties();
    expect(none.wantsStatusbar).toBe(false);
  });

  describe("the Mark-all press", () => {
    const LOWER_M = "m".charCodeAt(0);
    const UPPER_M = "M".charCodeAt(0);

    /** A game with the hook that also answers every letter M it is offered,
     * as a game where M is a value does: `seen` is what reached it. */
    function marking(keypadHasM: boolean) {
      const seen: number[] = [];
      const game: typeof fakeGame = {
        ...fakeGame,
        markAll: () => "inc",
        requestKeys: () => (keypadHasM ? [{ button: LOWER_M, label: "m" }] : []),
        interpretMove: (_s, _ui, _ds, _p, button) => {
          seen.push(button);
          return button === LOWER_M || button === UPPER_M ? "inc" : null;
        },
      };
      const h = harness(game);
      h.m.newGame();
      return { h, seen };
    }

    it("is a control exactly when the game has the hook", () => {
      expect(new Midend(fakeGame).getStaticProperties().canMarkAll).toBe(false);
      expect(marking(false).h.m.getStaticProperties().canMarkAll).toBe(true);
    });

    it("makes the hook's move for its button, and never asks the game", () => {
      for (const keypadHasM of [false, true]) {
        const { h, seen } = marking(keypadHasM);
        expect(h.m.processInput(0, 0, MARK_ALL_BUTTON)).toBe(true);
        expect(h.m.formatAsText()).toBe("count=1");
        expect(seen).toEqual([]);
      }
    });

    it("makes it for the letter where the keypad has no M", () => {
      for (const letter of [LOWER_M, UPPER_M, UPPER_M | MOD_SHFT]) {
        const { h, seen } = marking(false);
        expect(h.m.processInput(0, 0, letter)).toBe(true);
        expect(h.m.formatAsText()).toBe("count=1");
        expect(seen, `key ${letter}`).toEqual([]);
      }
    });

    it("hands the letter to a game whose keypad has an M", () => {
      const { h, seen } = marking(true);
      expect(h.m.processInput(0, 0, LOWER_M)).toBe(true);
      expect(seen).toEqual([LOWER_M]);
    });

    it("declines the button for a game without the hook", () => {
      const h = harness(fakeGame);
      h.m.newGame();
      expect(h.m.processInput(0, 0, MARK_ALL_BUTTON)).toBe(false);
    });
  });

  it("referenceTitle names the reference aid; getReference returns its model", () => {
    expect(new Midend(fakeGame).getStaticProperties().referenceTitle).toBeNull();
    const m = new Midend(refGame());
    m.newGameFromId("t3:g3-0");
    expect(m.getStaticProperties().referenceTitle).toBe("Things");
    const model = m.getReference();
    expect(model?.sections[0].items.map((i) => i.key)).toEqual(["a", "b"]);
    expect(model?.selected).toBeNull();
    expect(model?.hinted).toEqual([]);
  });

  it("getReference names the displayed hint step's reference items as hinted", () => {
    const step = {
      move: { type: "inc" },
      rung: "r",
      explanation: "x",
      reference: ["b"],
    };
    const m = new Midend({
      ...refGame(),
      hint: { ...refGame().hint, plan: () => ({ ok: true, steps: [step] }) },
    } as unknown as typeof fakeGame);
    m.newGameFromId("t3:g3-0");
    expect(m.hint()).toBeNull();
    expect(m.getReference()?.hinted).toEqual(["b"]);
  });

  it("selectReference repaints and spotlights but records no move", () => {
    const d = driveMidend(refGame());
    const m = d.midend;
    m.newGameFromId("t3:g3-0");

    const lastMoveCounts = () => {
      const s = d.last("game-state-change");
      return { current: s?.currentMove, total: s?.totalMoves, canUndo: s?.canUndo };
    };
    const before = lastMoveCounts();
    const redrawsBefore = d.redraws();

    m.selectReference("b");

    expect(d.redraws()).toBe(redrawsBefore + 1); // it repainted
    expect(m.getReference()?.selected).toBe("b"); // it spotlighted
    // …but added no history entry: move counters are unchanged.
    expect(lastMoveCounts()).toEqual(before);
    expect(before.canUndo).toBe(false);
  });

  it("plays a move a reference selection answers with, as the player's own", () => {
    const base = refGame();
    const d = driveMidend({
      ...base,
      reference: { ...base.reference, select: () => ({ type: "inc" }) },
    } as unknown as typeof fakeGame);
    d.midend.newGameFromId("t3:g3-0");
    expect(d.last("game-state-change")?.canUndo).toBe(false);
    d.midend.selectReference("a");
    const s = d.last("game-state-change");
    expect({ current: s?.currentMove, canUndo: s?.canUndo }).toEqual({
      current: 1,
      canUndo: true,
    });
  });

  it("sends the Ui the reference watches, so the panel fetches again on a Ui change", () => {
    const d = driveMidend(refGame());
    d.midend.newGameFromId("t3:g3-0");
    expect(d.last("game-state-change")?.referenceWatch).toBe("");
    d.midend.selectReference("b");
    expect(d.last("game-state-change")?.referenceWatch).toBe("b");

    const plain = driveMidend(fakeGame);
    plain.midend.newGameFromId("t3:g3-0");
    expect(plain.last("game-state-change")).not.toBeNull();
    expect(plain.last("game-state-change")?.referenceWatch).toBeUndefined();
  });
});

// A displayed hint step is never stale. The engine-level guarantee: before (re-)displaying a stored step, the midend asks
// the game's `hint.refreshStep` whether parts of it are already resolved and
// drops/advances past them. Modeled here with the smallest game whose move has
// a side effect that resolves a *later* plan step (Towers' auto-pencil shape):
// striking candidate `i` also strikes `i+1`, so the plan [strike 0, strike 1,
// strike 2] has step 1 resolved out from under it by step 0's side effect.
interface StrikeState {
  n: number;
  struck: number; // bitmask of removed candidates
}
type StrikeMove = { type: "strike"; i: number } | { type: "noop" };
const present = (s: StrikeState, i: number) => (s.struck & (1 << i)) === 0;

function strikeGame(opts: {
  sideEffect: boolean;
}): Game<{ n: number }, StrikeState, StrikeMove, null, { started: boolean }> {
  return {
    ...(fakeGame as unknown as Game<
      { n: number },
      StrikeState,
      StrikeMove,
      null,
      { started: boolean }
    >),
    id: "__strike__",
    defaultParams: () => ({ n: 3 }),
    menu: { boards: [{ n: 3 }] },
    encodeParams: (p) => `n${p.n}`,
    decodeParams: (s) => ({ n: Number(/^n(\d+)$/.exec(s)?.[1] ?? 3) }),
    validateParams: () => null,
    newDesc: () => ({ desc: "g0-0" }),
    newState: (p) => ({ n: p.n, struck: 0 }),
    newUi: () => null,
    // button 100+i strikes candidate i directly (no coordinate mapping needed).
    interpretMove: (_s, _ui, _ds, _p, button) =>
      button >= 100 ? { type: "strike", i: button - 100 } : { type: "noop" },
    executeMove: (s, m) => {
      if (m.type === "noop") return s;
      let struck = s.struck | (1 << m.i);
      // The side effect that creates staleness: resolve the next candidate too.
      if (opts.sideEffect && m.i + 1 < s.n) struck |= 1 << (m.i + 1);
      return { n: s.n, struck };
    },
    status: (s) => (s.struck === (1 << s.n) - 1 ? "solved" : "ongoing"),
    solve: () => ({ ok: false, error: SOLUTION_UNKNOWN }),
    hint: {
      plan: (s) => {
        const steps = [];
        for (let i = 0; i < s.n; i++) {
          if (present(s, i)) {
            steps.push({
              move: { type: "strike", i } as StrikeMove,
              rung: "strike",
              explanation: `Strike candidate ${i}`,
              // One journey, counted as "Step i of n" (Towers' dup chain).
              continuesPrevious: i > 0,
            });
          }
        }
        return steps.length
          ? { ok: true, steps }
          : { ok: false, error: NO_MOVE_WORTH_MAKING };
      },
      rungs: ["strike"],
      marks: { roles: {} },
      keepTrack: (m, step) =>
        m.type === "strike" && step.move.type === "strike" && m.i === step.move.i
          ? "completed"
          : "off",
      gesture: (_s, _ui, _ds, m) => (m.type === "strike" ? [key(100 + m.i)] : []),
      refreshStep: (step, state) =>
        step.move.type === "strike" && present(state, step.move.i) ? step : null,
    },
    textFormat: (s) => `struck=${s.struck}`,
  };
}

function strikeInternals(
  m: Midend<{ n: number }, StrikeState, StrikeMove, null, { started: boolean }>,
) {
  return m as unknown as { activeHint: { steps: StrikeMove[]; index: number } | null };
}

describe("Midend re-validates a kept plan (a displayed step is never stale)", () => {
  it("skips a continuation step a completed move's side effects already resolved", () => {
    const m = new Midend(strikeGame({ sideEffect: true }));
    m.newGame();
    expect(m.hint()).toBeNull(); // plan: strike 0,1,2; displays step 0
    expect((m.activeHintStep()?.move as StrikeMove & { i: number }).i).toBe(0);

    // Strike candidate 0 — its side effect also strikes candidate 1, so the
    // stored step 1 is now resolved. The midend must advance past it to step 2.
    expect(m.processInput(0, 0, 100)).toBe(true);
    expect(m.activeHintStep(), "the player's own move shows no step").toBeNull();
    expect(m.hint()).toBeNull();
    const shown = m.activeHintStep();
    expect(
      (shown?.move as StrikeMove & { i: number }).i,
      "the stale step (candidate 1, already struck) must be skipped",
    ).toBe(2);
  });

  it("without the side effect, the same move keeps the next step live", () => {
    const m = new Midend(strikeGame({ sideEffect: false }));
    m.newGame();
    m.hint();
    m.processInput(0, 0, 100); // strike 0 only
    m.hint();
    expect((m.activeHintStep()?.move as StrikeMove & { i: number }).i).toBe(1);
  });

  it("reports where a displayed step sits in its journey", () => {
    // "Step 2 of 3" in the chrome. The journey is the unit the collection
    // already has — a lead leg plus the steps flagged `continuesPrevious` — so
    // this is derived from what the game says for its own reasons, and a game
    // that never groups steps simply reports a journey of one.
    const d = driveMidend(strikeGame({ sideEffect: false }));
    const m = d.midend;
    const seen = () =>
      d.notes.flatMap((n) =>
        n.type === "status-bar-change" && n.hintJourney ? [n.hintJourney] : [],
      );
    m.newGame();
    m.hint(); // plan: strike 0, 1, 2 — legs 1 and 2 continue the first
    expect(seen().at(-1)).toEqual({ index: 1, length: 3 });

    m.processInput(0, 0, 100); // strike 0 by hand, which hides the hint
    m.hint(); // the second leg, asked for
    expect(seen().at(-1)).toEqual({ index: 2, length: 3 });

    expect(seen(), "the whole run, so an off-by-one is visible").toEqual([
      { index: 1, length: 3 },
      { index: 2, length: 3 },
    ]);
  });

  it("reports no journey when no hint is displayed", () => {
    // The absence matters as much as the number: a stale "Step 3 of 3" left
    // beside a board with no hint on it is a label for something that is not
    // there.
    const d = driveMidend(strikeGame({ sideEffect: false }));
    d.midend.newGame();
    const seen = d.notes.flatMap((n) =>
      n.type === "status-bar-change" ? [n.hintJourney] : [],
    );
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)).toBeNull();
  });

  it("a scripted replay drops the stored plan, and hint() recomputes fresh", () => {
    const m = new Midend(strikeGame({ sideEffect: true }));
    m.newGame();
    m.hint(); // plan strike 0,1,2
    // A scripted replay bypasses `hint.keepTrack` (the moves are setup, not an
    // answer to the displayed hint), so the stored plan is dropped, as a
    // self-played move drops it; see `Midend.playMoves`.
    m.playMoves([{ type: "strike", i: 0 }]);
    expect(strikeInternals(m).activeHint, "playMoves drops the stored plan").toBeNull();
    // Side effects covered 1; strike 2 solves the board. Re-asking
    // recomputes fresh — and refuses on a solved board.
    m.playMoves([{ type: "strike", i: 2 }]);
    expect(m.hint()).toBe(ALREADY_SOLVED);
    expect(strikeInternals(m).activeHint).toBeNull();
  });
});

describe("Midend executeHint plays the stored plan", () => {
  let h: ReturnType<typeof harness>;
  const explanation = () => h.sent("status-bar-change").activeHintExplanation;

  it("executes the whole plan verbatim — hint() is computed once, not per step", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame(); // target 3
    expect(h.m.executeHint()).toBeNull();
    expect(h.m.executeHint()).toBeNull();
    expect(h.m.executeHint()).toBeNull();
    expect(c.hintCalls()).toBe(1);
    expect(h.m.formatAsText()).toBe("count=3");
    expect(h.state()?.status).toBe("solved");
    // Plan exhausted + board solved ⇒ cleared, with the win flash still to run.
    expect(h.timerActive()).toBe(true);
    expect(explanation()).toBeUndefined();
  });

  it("computes a plan when none is stored, then previews the next step", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    expect(h.m.executeHint()).toBeNull();
    expect(c.hintCalls()).toBe(1);
    expect(h.m.formatAsText()).toBe("count=1");
    // fakeGame has no animation ⇒ the step settles synchronously and
    // the *next* step is already on display.
    expect(explanation()).toBe("Increment the counter to 2");
  });

  it("executeHint(true) applies and hides instead of previewing (stepper mode)", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame(); // target 3
    // Apply step 1 in single-step (Hint-button stepper) mode.
    expect(h.m.executeHint(true)).toBeNull();
    expect(c.hintCalls()).toBe(1);
    expect(h.m.formatAsText()).toBe("count=1"); // the move did land
    // The plan is hidden — no preview of the next step (unlike auto-play).
    expect(h.m.activeHintStep()).toBeNull();
    expect(explanation()).toBeUndefined();
    // …but the plan advanced and is still stored: a fresh hint() re-shows the
    // next step without recomputing (show/apply alternation).
    h.m.hint();
    expect(c.hintCalls()).toBe(1);
    expect(h.m.activeHintStep()?.explanation).toBe("Increment the counter to 2");
    expect(explanation()).toBe("Increment the counter to 2");
  });

  it("executes the stored plan's current step after manual progress", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, LEFT_BUTTON); // completes step 1 manually
    expect(h.m.executeHint()).toBeNull(); // plays step 2
    expect(c.hintCalls()).toBe(1);
    expect(h.m.formatAsText()).toBe("count=2");
    expect(explanation()).toBe("Increment the counter to 3");
  });

  it("recomputes after the plan was invalidated", () => {
    const c = countingHintGame();
    h = harness(c.game);
    h.m.newGame();
    h.m.hint();
    h.m.processInput(0, 0, RIGHT_BUTTON); // off-plan: drops the plan
    expect(h.m.executeHint()).toBeNull();
    expect(c.hintCalls()).toBe(2);
  });

  it("refuses on a solved board", () => {
    h = harness();
    h.m.newGame();
    h.m.solve();
    expect(h.m.executeHint()).toBe(ALREADY_SOLVED);
  });

  it("does not replay a step whose animation has not settled yet", () => {
    // An animated game: executeHint normally advances at animation
    // settle. Calling executeHint again *before* the settle must
    // advance past the in-flight step (its move is already applied),
    // not execute the same move twice.
    const c = countingHintGame();
    h = harness({ ...c.game, animLength: () => 1 });
    h.m.newGame();
    h.m.executeHint(); // step 1 in flight, no timer ticks driven
    h.m.executeHint(); // must play step 2, not step 1 again
    expect(c.hintCalls()).toBe(1);
    expect(h.m.formatAsText()).toBe("count=2");
  });

  it("answers a hint asked while the applied step animates with the next step", () => {
    // The stepper's two beats pressed quickly: Apply, then Hint before the
    // applied move lands. The answer is the step after the one in flight, and
    // the settle must not take it down again.
    const c = countingHintGame();
    h = harness({ ...c.game, animLength: () => 1 });
    h.m.newGame();
    h.m.hint();
    h.m.executeHint(true); // step 1 in flight
    expect(h.m.hint()).toBeNull();
    expect(h.m.activeHintStep()?.explanation).toBe("Increment the counter to 2");
    h.m.timer(2); // the move lands
    expect(h.m.activeHintStep()?.explanation).toBe("Increment the counter to 2");
    expect(explanation()).toBe("Increment the counter to 2");
    h.m.executeHint(true);
    expect(h.m.formatAsText()).toBe("count=2");
  });
});

describe("Midend executeHint plays a step's gesture, never its move", () => {
  it("sends a click to interpretMove as a press and its release", () => {
    const buttons: number[] = [];
    const h = harness({
      ...fakeGame,
      interpretMove: (s, ui, ds, p, button) => {
        buttons.push(button);
        return fakeGame.interpretMove(s, ui, ds, p, button);
      },
    });
    h.m.newGame();
    expect(h.m.executeHint()).toBeNull();
    expect(buttons).toEqual([LEFT_BUTTON, LEFT_RELEASE]);
    expect(h.m.formatAsText()).toBe("count=1");
  });

  it("releases a declined press where it was pressed, as the frontend does", () => {
    // Guess acts only on the release of a press it declines.
    const buttons: number[] = [];
    const h = harness({
      ...withHint({ gesture: () => [drag({ x: 0, y: 0 }, { x: 5, y: 0 })] }),
      interpretMove: (_s, _ui, _ds, _p, button) => {
        buttons.push(button);
        return button === LEFT_RELEASE ? "inc" : null;
      },
    });
    h.m.newGame();
    expect(h.m.executeHint()).toBeNull();
    expect(buttons).toEqual([LEFT_BUTTON, LEFT_RELEASE]);
    expect(h.m.formatAsText()).toBe("count=1");
  });

  it("plays a step the pointer makes in several moves, completing on the last", () => {
    // One step jumps to the target; the pointer gets there one `inc` at a time,
    // as Net's half turn is two quarter turns.
    const h = harness(
      withHint({
        plan: () => ({
          ok: true,
          steps: [{ move: "solve", rung: "inc", explanation: "Finish" }],
        }),
        keepTrack: (m, _step, s) =>
          m !== "inc" ? "off" : s.count + 1 >= s.target ? "completed" : "onTrack",
        gesture: (s) =>
          Array.from({ length: s.target - s.count }, () => click({ x: 0, y: 0 })),
      }),
    );
    h.m.newGame(); // target 3
    expect(h.m.executeHint()).toBeNull();
    expect(h.m.formatAsText()).toBe("count=3");
    expect(h.state()?.status).toBe("solved");
  });

  it("refuses a gesture that makes a move off its step", () => {
    const h = harness(
      withHint({ gesture: () => [click({ x: 0, y: 0 }, "secondary")] }),
    );
    h.m.newGame();
    expect(() => h.m.executeHint()).toThrow(/makes a move off its step: "dec"/);
  });

  it("refuses a key that no on-screen control sends", () => {
    const h = harness(withHint({ gesture: () => [key(65)] }));
    h.m.newGame();
    expect(() => h.m.executeHint()).toThrow(/presses key 65, which no on-screen/);
  });

  it("refuses a gesture that ends without completing its step", () => {
    const h = harness({
      ...withHint({ gesture: () => [key(65)] }),
      requestKeys: () => [{ button: 65, label: "A" }],
    });
    h.m.newGame();
    expect(() => h.m.executeHint()).toThrow(/does not complete its step/);
  });

  it("refuses to play a hint with neither a gesture nor targets", () => {
    const h = harness(withHint({ gesture: undefined }));
    h.m.newGame();
    expect(() => h.m.executeHint()).toThrow(
      /names its gesture, or its targets and verbs/,
    );
  });
});

describe("Midend mistake overlay (findMistakes lifecycle)", () => {
  // A game that flags exactly one mistake when count === 1, and whose
  // redraw emits a sentinel op (a circle of radius 999) iff the engine
  // handed it a non-empty mistakes overlay — so a test can observe the
  // overlay being shown and then cleared on the next transition.
  const MISTAKE_SENTINEL = 999;
  const mistakeGame: typeof fakeGame = {
    ...fakeGame,
    mistakes: {
      find: (s) => (s.count === 1 ? [{ x: 1, y: 1 }] : []),
      clear: () => [],
    },
    redraw: (dr, ds, frame) => {
      const {
        prev,
        state: s,
        dir,
        ui,
        animTime: at,
        flash: ft,
        hint,
        mistakes,
      } = frame;
      fakeGame.redraw?.(dr, ds, {
        prev,
        state: s,
        dir,
        ui,
        animTime: at,
        flash: ft,
        hint,
      });
      if (mistakes && mistakes.length > 0) {
        dr.drawCircle({ x: 0, y: 0 }, MISTAKE_SENTINEL, 0, 0);
      }
    },
  };
  const sawSentinel = (ops: ReturnType<typeof recordingDrawing>["ops"]) =>
    ops.some((o) => o.op === "circle" && o.r === MISTAKE_SENTINEL);

  it("reports the capability and count, and displays then clears the overlay", () => {
    const h = harness(mistakeGame);
    h.m.newGame();
    expect(h.m.getStaticProperties().canCheck).toBe(true);

    // count 0 → no mistakes.
    expect(h.m.findMistakes()).toBe(0);

    // Move to count 1 → one mistake.
    h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.m.findMistakes()).toBe(1);

    // The overlay is now displayed: a redraw hands the game the list.
    const a = recordingDrawing();
    h.m.redraw(a.dr);
    expect(sawSentinel(a.ops)).toBe(true);

    // Any move clears the overlay: the next redraw has no mistakes.
    h.m.processInput(0, 0, LEFT_BUTTON); // count → 2
    const b = recordingDrawing();
    h.m.redraw(b.dr);
    expect(sawSentinel(b.ops)).toBe(false);
  });

  it("a game without findMistakes reports no capability and zero", () => {
    const h = harness();
    h.m.newGame();
    expect(h.m.findMistakes()).toBe(0);
    expect(h.m.check()).toEqual({ kind: "sound", mistakesChecked: false });
    // A game with neither hook cannot check at all.
    const bare = new Midend({ ...fakeGame, hint: DRAFT_HINT });
    expect(bare.getStaticProperties().canCheck).toBe(false);
  });

  it("refuses a hint on a board with mistakes itself, and highlights them", () => {
    // "Fix the highlighted mistakes first" promises a highlight, so the midend
    // says it only with the mistakes on the overlay Check & Save uses, and
    // never asks the game to deduce from a wrong board.
    let asked = 0;
    const h = harness(
      withHint(
        {
          plan: (s) => {
            asked++;
            return fakeGame.hint.plan(s);
          },
        },
        mistakeGame,
      ),
    );
    h.m.newGame();
    // Move to count 1 → the board now has a mistake, and no overlay yet.
    h.m.processInput(0, 0, LEFT_BUTTON);
    const before = recordingDrawing();
    h.m.redraw(before.dr);
    expect(sawSentinel(before.ops)).toBe(false);

    expect(h.m.hint()).toBe(FIX_MISTAKES_FIRST);
    expect(asked).toBe(0);
    const after = recordingDrawing();
    h.m.redraw(after.dr);
    expect(sawSentinel(after.ops)).toBe(true);
  });

  it("refuses a hint on a finished board itself, without asking the game", () => {
    let asked = 0;
    const h = harness(
      withHint({
        plan: (s) => {
          asked++;
          return fakeGame.hint.plan(s);
        },
      }),
    );
    h.m.newGame();
    for (let i = 0; i < 3; i++) h.m.processInput(0, 0, LEFT_BUTTON);
    expect(h.state()?.status).toBe("solved");
    expect(h.m.hint()).toBe(ALREADY_SOLVED);
    expect(h.m.executeHint()).toBe(ALREADY_SOLVED);
    expect(asked).toBe(0);
  });

  it("a game's own refusal on a sound board highlights nothing", () => {
    const h = harness(
      withHint(
        { plan: () => ({ ok: false, error: NO_MOVE_WORTH_MAKING }) },
        mistakeGame,
      ),
    );
    h.m.newGame(); // count 0 ⇒ findMistakes returns []
    expect(h.m.hint()).toBe(NO_MOVE_WORTH_MAKING);
    const after = recordingDrawing();
    h.m.redraw(after.dr);
    expect(sawSentinel(after.ops)).toBe(false);
  });
});

describe("Midend changedState hook (upstream game_changed_state)", () => {
  /** A fake game with a recording `changedState`, a real Ui, and an
   * input that can return UI_UPDATE (RIGHT) or a move (LEFT). */
  function makeRecordingGame() {
    const calls: Array<{ old: number | null; next: number }> = [];
    const game: Game<
      { target: number },
      { count: number; target: number },
      "inc",
      { edits: number },
      FakeDrawState
    > = {
      ...(fakeGame as unknown as Game<
        { target: number },
        { count: number; target: number },
        "inc",
        { edits: number },
        FakeDrawState
      >),
      newUi: () => ({ edits: 0 }),
      changedState: (_ui, oldState, newState) => {
        calls.push({ old: oldState ? oldState.count : null, next: newState.count });
      },
      interpretMove: (_s, _ui, _ds, _p, button) =>
        button === RIGHT_BUTTON ? UI_UPDATE : button === LEFT_BUTTON ? "inc" : null,
      executeMove: (s) => ({ ...s, count: s.count + 1 }),
    };
    return { game, calls };
  }

  it("fires once at new-game with oldState = null", () => {
    const { game, calls } = makeRecordingGame();
    const m = new Midend(game);
    m.newGame();
    expect(calls).toHaveLength(1);
    expect(calls[0].old).toBeNull();
    expect(calls[0].next).toBe(0);
  });

  it("fires on move, undo, redo, and restart", () => {
    const { game, calls } = makeRecordingGame();
    const m = new Midend(game);
    m.newGame();
    calls.length = 0;

    m.processInput(0, 0, LEFT_BUTTON); // move: count 0 -> 1
    expect(calls.at(-1)).toEqual({ old: 0, next: 1 });

    m.undo(); // 1 -> 0
    expect(calls.at(-1)).toEqual({ old: 1, next: 0 });

    m.redo(); // 0 -> 1
    expect(calls.at(-1)).toEqual({ old: 0, next: 1 });

    const before = calls.length;
    m.restartGame(); // back to the initial state
    expect(calls.length).toBe(before + 1);
    expect(calls.at(-1)?.next).toBe(0);
  });

  it("does NOT fire on a bare UI_UPDATE", () => {
    const { game, calls } = makeRecordingGame();
    const m = new Midend(game);
    m.newGame();
    calls.length = 0;
    const handled = m.processInput(0, 0, RIGHT_BUTTON); // UI_UPDATE
    expect(handled).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("Midend pointer hover (Game.hover)", () => {
  it("reports no tracking, and swallows a hover, for a game without the hook", () => {
    // The enrollment is the hook itself, so this is what a game that has never
    // heard of hovering does — and it is what lets the app send nothing at all
    // rather than pay a worker round trip per pointer move to learn nothing.
    const h = harness();
    h.m.newGame();
    expect(h.m.tracksHover).toBe(false);
    const before = h.redraws();
    expect(h.m.processHover({ x: 1, y: 1 })).toBe(false);
    expect(h.redraws()).toBe(before);
  });

  it("repaints on a hover the game acts on, and not on one it ignores", () => {
    // `null` from `hover` means "nothing changed", and the midend must take it
    // literally: a pointer sweep crosses one tile many times, and a repaint per
    // event is the cost this return value exists to avoid.
    let seen: { x: number; y: number } | null = null;
    let answer: typeof UI_UPDATE | null = UI_UPDATE;
    const game = {
      ...fakeGame,
      hover(
        _s: unknown,
        _ui: unknown,
        _ds: unknown,
        p: { x: number; y: number } | null,
      ) {
        seen = p;
        return answer;
      },
    } as typeof fakeGame;

    const h = harness(game);
    h.m.newGame();
    expect(h.m.tracksHover).toBe(true);

    const before = h.redraws();
    expect(h.m.processHover({ x: 4, y: 7 })).toBe(true);
    expect(seen).toEqual({ x: 4, y: 7 });
    expect(h.redraws()).toBeGreaterThan(before);

    answer = null;
    const settled = h.redraws();
    expect(h.m.processHover({ x: 5, y: 7 })).toBe(false);
    expect(h.redraws()).toBe(settled);
  });

  it("delivers the pointer leaving as a hover of null", () => {
    // A game that ignored this would leave its highlight on screen after the
    // pointer is gone, which is the whole failure this argument exists for.
    let seen: unknown = "never called";
    const game = {
      ...fakeGame,
      hover(_s: unknown, _ui: unknown, _ds: unknown, p: unknown) {
        seen = p;
        return UI_UPDATE;
      },
    } as typeof fakeGame;

    const h = harness(game);
    h.m.newGame();
    expect(h.m.processHover(null)).toBe(true);
    expect(seen).toBeNull();
  });
});
