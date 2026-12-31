/**
 * Behavioral tests for the engine's per-game preferences hook (the
 * idiomatic-TS realization of upstream `get_prefs`/`set_prefs`): the
 * declarative `Game.prefs`, the midend's
 * `getPreferencesConfig`/`getPreferences`/`setPreferences`, value
 * coercion, retention across a new game, and the empty result for a
 * game that declares no prefs.
 */

import { describe, expect, it } from "vitest";
import { game as mapGame } from "../../generated/games/map/map.game.ts";
import { DRAFT_HINT, type Game } from "../contract/game.ts";
import { SOLUTION_UNKNOWN } from "../contract/solve-failure.ts";
import type { ConfigValues } from "../contract/types.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { fakeGame, NOTHING_AT_HAND, NOTHING_PLAYED } from "../testing/fake-game.ts";
import { Midend } from "./midend.ts";
import { SHOW_TARGET_PREF, SHOW_TIMER_PREF } from "./midend-prefs.ts";

/** The game's own preferences: every game also carries the engine's timer
 * preference, which `midend.test.ts` covers. */
function gamePrefs(m: { getPreferences(): ConfigValues }): ConfigValues {
  const { [SHOW_TIMER_PREF]: _, [SHOW_TARGET_PREF]: __, ...rest } = m.getPreferences();
  return rest;
}

/** A ui carrying the two preference shapes: a boolean and a choice. */
interface PrefUi {
  highlight: boolean;
  style: number; // 0 = Circles, 1 = Numbers
  scratch: number; // a non-pref field, reset by newUi each game
}

interface PrefState {
  n: number;
}

/** Smallest game exercising the prefs hook: a boolean pref defaulting
 * ON and a two-way choice pref defaulting to index 0. */
const prefGame: Game<{ n: number }, PrefState, "noop", PrefUi> = {
  id: "__pref__",
  input: {},
  callouts: () => [],
  animLength: () => 0,
  deal: { finishesByDeduction: nothingToDeduce },
  defaultParams: () => ({ n: 1 }),
  menu: { boards: [{ n: 1 }] },
  encodeParams: (p) => `n${p.n}`,
  decodeParams: (s) => ({ n: Number(s.slice(1)) }),
  validateParams: () => null,
  newDesc: () => ({ desc: "d" }),
  newState: (p) => ({ n: p.n }),
  played: NOTHING_PLAYED,
  // Defaults live in newUi (the divergence point, exactly like Untangle):
  // highlight ON, style Circles.
  newUi: () => ({ highlight: true, style: 0, scratch: 0 }),
  atHand: () => NOTHING_AT_HAND,
  interpretMove: () => null,
  executeMove: (s) => s,
  status: () => "ongoing",
  colors: () => [
    [1, 1, 1],
    [0, 0, 0],
  ],
  computeSize: () => ({ w: 10, h: 10 }),
  // Required members this double has nothing to say about.
  newDrawState: () => null,
  redraw: () => {},
  paramConfig: [],
  solve: () => ({ ok: false, error: SOLUTION_UNKNOWN }),
  hint: DRAFT_HINT,
  preferredTileSize: 32,
  prefs: [
    {
      kw: "highlight",
      name: "Highlight things",
      type: "boolean",
      get: (ui) => ui.highlight,
      set: (ui, v) => {
        ui.highlight = v;
      },
    },
    {
      kw: "style",
      name: "Display style",
      type: "choices",
      choices: ["Circles", "Numbers"],
      get: (ui) => ui.style,
      set: (ui, v) => {
        ui.style = v;
      },
    },
  ],
};

function start(
  game = prefGame,
): Midend<{ n: number }, PrefState, "noop", PrefUi, unknown> {
  const m = new Midend(game);
  m.newGame();
  return m;
}

describe("engine preferences hook", () => {
  it("builds a config description from the declarative prefs", () => {
    const cfg = start().getPreferencesConfig();
    expect(cfg.items["highlight"]).toEqual({
      type: "boolean",
      name: "Highlight things",
    });
    expect(cfg.items["style"]).toEqual({
      type: "choices",
      name: "Display style",
      choicenames: ["Circles", "Numbers"],
    });
  });

  it("reports current values read off the live ui (defaults from newUi)", () => {
    expect(gamePrefs(start())).toEqual({ highlight: true, style: 0 });
  });

  it("round-trips set → get for both item types", () => {
    const m = start();
    expect(m.setPreferences({ highlight: false, style: 1 })).toBeUndefined();
    expect(gamePrefs(m)).toEqual({ highlight: false, style: 1 });
  });

  it("applies only the keys present, leaving others unchanged", () => {
    const m = start();
    m.setPreferences({ style: 1 });
    expect(gamePrefs(m)).toEqual({ highlight: true, style: 1 });
  });

  it("coerces loosely-typed values (DB JSON / legacy)", () => {
    const m = start();
    // A string index for a choice, a string boolean — as a permissive
    // store might hand back.
    m.setPreferences({ highlight: "true", style: "1" });
    expect(gamePrefs(m)).toEqual({ highlight: true, style: 1 });
    m.setPreferences({ highlight: false });
    expect(gamePrefs(m)).toEqual({ highlight: false, style: 1 });
  });

  it("repaints when a preference changes", () => {
    const d = driveMidend(prefGame);
    d.midend.newGame();
    const before = d.redraws();
    d.midend.setPreferences({ highlight: false });
    expect(d.redraws()).toBeGreaterThan(before);
  });

  it("retains a preference across a new game (ui is recreated by newUi)", () => {
    const m = start();
    m.setPreferences({ highlight: false, style: 1 });
    m.newGame(); // recreates ui via newUi (defaults highlight=true, style=0)
    expect(gamePrefs(m)).toEqual({ highlight: false, style: 1 });
  });

  it("offers only the engine's own preferences for a game that declares none", () => {
    const m = new Midend(fakeGame);
    m.newGame();
    expect(Object.keys(m.getPreferencesConfig().items)).toEqual([
      SHOW_TIMER_PREF,
      SHOW_TARGET_PREF,
    ]);
    expect(gamePrefs(m)).toEqual({});
    expect(m.setPreferences({ anything: true })).toBeUndefined();
  });

  it("stores prefs set before a game starts and applies them on start", () => {
    const m = new Midend(prefGame);
    // No game yet: setPreferences stores but cannot apply (no ui).
    expect(gamePrefs(m)).toEqual({});
    m.setPreferences({ highlight: false, style: 1 });
    m.newGame();
    expect(gamePrefs(m)).toEqual({ highlight: false, style: 1 });
  });

  it("replaces the set, putting what it leaves out back to the default", () => {
    const m = start();
    m.setPreferences({ highlight: false, style: 1, [SHOW_TIMER_PREF]: false });
    m.replacePreferences({ style: 1 });
    expect(m.getPreferences()).toEqual({
      highlight: true,
      style: 1,
      [SHOW_TIMER_PREF]: true,
    });
    // And the forgotten value does not come back with the next board.
    m.newGame();
    expect(gamePrefs(m)).toEqual({ highlight: true, style: 1 });
    m.replacePreferences({});
    expect(gamePrefs(m)).toEqual({ highlight: true, style: 0 });
  });

  it("drops a stored hint plan when a preference changes, since the plan read them", () => {
    // Map's plan opens with its Mark-all press under "Every candidate first"
    // and never under the default, so the first step says which reading
    // built the plan.
    const d = driveMidend(mapGame);
    const m = d.midend;
    const shown = () => d.last("status-bar-change")?.activeHintExplanation ?? null;
    m.newGame();
    expect(m.hint()).toBeNull();
    expect(shown()).not.toMatch(/^Start by penciling/);
    // Apply the displayed step, so the plan is stored and continuing.
    expect(m.executeHint()).toBeNull();
    m.setPreferences({ "hint-notes": 1 });
    expect(shown()).toBeNull();
    expect(m.hint()).toBeNull();
    expect(shown()).toMatch(/^Start by penciling/);
  });
});
