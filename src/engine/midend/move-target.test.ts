/**
 * The move target the engine offers of its own: when it is worked out, what is
 * said of it, and what makes it go. Which games give one, and how good it is,
 * is `guards/move-target-games.test.ts`'s.
 */

import { describe, expect, it, vi } from "vitest";
import { DRAFT_HINT, type Game } from "../contract/game.ts";
import { PUZZLE_NOT_REASONABLE } from "../contract/hint-refusal.ts";
import type { MoveTarget } from "../contract/types.ts";
import { LEFT_BUTTON } from "../input/pointer.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { fakeGame } from "../testing/fake-game.ts";
import { dealBoard } from "./deal.ts";
import { SHOW_TARGET_PREF } from "./midend-prefs.ts";

type Fake =
  typeof fakeGame extends Game<infer P, infer S, infer M, infer U, infer D>
    ? Game<P, S, M, U, D>
    : never;

const BOARD = "t3:g3-1";
const PAR: MoveTarget = { moves: 2, proved: false };

/** The fake game with a target, on a board opened by its ID, which gives
 * none. */
function aimed(target: MoveTarget | null = PAR, over: Partial<Fake> = {}) {
  const of = vi.fn(() => target);
  const game: Fake = {
    ...fakeGame,
    statusbarText: (s, _ui, t = null) => `count ${s.count} of ${t?.moves ?? "none"}`,
    moveTarget: {
      called: ["step", "steps"],
      count: (s) => s.count,
      of,
      within: () => null,
    },
    ...over,
  };
  const h = driveMidend(game);
  h.midend.newGameFromId(BOARD);
  return {
    ...h,
    of,
    game,
    moves: () => h.last("moves-change")?.moves ?? null,
    bar: () => h.last("status-bar-change")?.statusBarText,
    press: () => h.midend.processInput(0, 0, LEFT_BUTTON),
  };
}

describe("the move target", () => {
  it("is looked for once the caller asks, and then said beside each move", () => {
    const h = aimed();
    expect(h.of).not.toHaveBeenCalled();
    expect(h.bar()).toBe("count 0 of none");
    expect(h.midend.targetDue()).toBe(true);
    h.midend.findTarget();
    expect(h.bar()).toBe("count 0 of 2");
    h.press();
    expect(h.bar()).toBe("count 1 of 2");
    expect(h.moves()).toEqual({
      count: 1,
      target: PAR,
      called: ["step", "steps"],
      assisted: false,
    });
    h.midend.findTarget();
    expect(h.of).toHaveBeenCalledTimes(1);
  });

  it("is not looked for again where the board has none", () => {
    const h = aimed(null, { hint: DRAFT_HINT });
    h.midend.findTarget();
    expect(h.midend.targetDue()).toBe(false);
    expect(h.moves()).toBeNull();
  });

  it("changes nothing where it is passed", () => {
    const h = aimed({ moves: 1, proved: false });
    h.midend.findTarget();
    h.press();
    h.press();
    expect(h.last("game-state-change")?.status).toBe("ongoing");
    h.press();
    expect(h.last("game-state-change")?.status).toBe("solved");
    expect(h.moves()?.count).toBe(3);
  });

  it("comes with a board dealt ahead, and is not looked for again", () => {
    const h = aimed();
    const kept = dealBoard(h.game, h.midend.dealParams());
    expect(kept?.target).toEqual(PAR);
    expect(h.of).toHaveBeenCalledTimes(1);
    h.midend.newGame(undefined, kept);
    expect(h.midend.targetDue()).toBe(false);
    expect(h.bar()).toBe("count 0 of 2");
    // The next board's is its own.
    h.midend.newGameFromId(BOARD);
    expect(h.moves()).toBeNull();
    expect(h.midend.targetDue()).toBe(true);
  });

  it("goes while the player has it off, and is not looked for", () => {
    const h = aimed();
    h.midend.setPreferences({ [SHOW_TARGET_PREF]: false });
    expect(h.midend.targetDue()).toBe(false);
    h.midend.setPreferences({ [SHOW_TARGET_PREF]: true });
    h.midend.findTarget();
    expect(h.bar()).toBe("count 0 of 2");
    h.midend.setPreferences({ [SHOW_TARGET_PREF]: false });
    expect(h.bar()).toBe("count 0 of none");
    expect(h.moves()).toBeNull();
  });

  it("goes where Solve finishes the board, and comes back when that is undone", () => {
    const h = aimed();
    h.midend.findTarget();
    h.press();
    h.midend.solve();
    expect(h.moves()).toBeNull();
    expect(h.bar()).not.toContain("of 2");
  });

  it("is said with the help a hint is", () => {
    const h = aimed();
    h.midend.findTarget();
    h.midend.hint();
    h.midend.executeHint();
    expect(h.moves()?.assisted).toBe(true);
  });

  it("is a preference of the games that have one, on until it is switched off", () => {
    const h = aimed();
    expect(h.midend.getPreferencesConfig().items[SHOW_TARGET_PREF]).toEqual({
      type: "boolean",
      name: "Show move target",
    });
    expect(h.midend.getPreferences()[SHOW_TARGET_PREF]).toBe(true);
    const none = driveMidend({ ...fakeGame, hint: DRAFT_HINT }).midend;
    none.newGameFromId(BOARD);
    expect(none.getPreferencesConfig().items).not.toHaveProperty(SHOW_TARGET_PREF);
    expect(none.targetDue()).toBe(false);
  });

  describe("of a game that has no line of its own", () => {
    /** The fake game as it is, whose hint is asked again after each step. */
    const hinted = (over: Partial<Fake> = {}) => {
      const h = driveMidend({ ...fakeGame, statusbarText: undefined, ...over });
      h.midend.newGameFromId(BOARD);
      return {
        ...h,
        bar: () => h.last("status-bar-change")?.statusBarText,
        press: () => h.midend.processInput(0, 0, LEFT_BUTTON),
      };
    };
    const find = (midend: { targetDue(): boolean; findTarget(): void }) => {
      while (midend.targetDue()) midend.findTarget();
    };

    it("is as many moves as the hint takes, said in a bar of the engine's", () => {
      const h = hinted();
      expect(h.midend.getStaticProperties().wantsStatusbar).toBe(true);
      expect(h.bar()).toBe("");
      find(h.midend);
      expect(h.bar()).toBe("Moves: 0 (par 3)");
      h.press();
      expect(h.bar()).toBe("Moves: 1 (par 3)");
      h.midend.undo();
      expect(h.bar()).toBe("Moves: 0 (par 3)");
    });

    it("is said after the words the game has", () => {
      const h = hinted({ statusbarText: (s) => `At ${s.count}` });
      find(h.midend);
      expect(h.bar()).toBe("At 0   Moves: 0 (par 3)");
    });

    it("counts from the start again after a restart", () => {
      const h = hinted();
      find(h.midend);
      h.press();
      h.midend.restartGame();
      expect(h.bar()).toBe("Moves: 0 (par 3)");
      h.press();
      expect(h.bar()).toBe("Moves: 1 (par 3)");
    });

    it("is none on a board the hint cannot finish", () => {
      const plan: Fake["hint"]["plan"] = () => ({
        ok: false,
        error: PUZZLE_NOT_REASONABLE,
      });
      const h = hinted({ hint: { ...fakeGame.hint, plan } });
      find(h.midend);
      expect(h.midend.targetDue()).toBe(false);
      expect(h.bar()).toBe("");
      expect(h.last("moves-change")?.moves ?? null).toBeNull();
    });
  });
});
