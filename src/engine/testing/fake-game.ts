/**
 * A tiny fake `Game` used only by the engine's behavioral tests (imported
 * solely from `*.test.ts`): the smallest thing that exercises every midend
 * path. A counter you increment toward a target, with a solver that jumps
 * straight to the target, a hint plan, a text format and a status bar; no
 * timed clock.
 *
 * State carries its own target, so `status(state)` is pure, as a real game
 * encodes its goal in its state.
 *
 * Its drawing members record each drawstate's identity, tile size and `redraw`
 * calls on the drawstate itself, so tests can assert on first-draw, resize and
 * force-redraw behavior without leaking globals.
 */

import { DESC_MALFORMED, descValue } from "../contract/desc-error.ts";
import type { AtHand, Game } from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../contract/hint-refusal.ts";
import { playedOf, readPlayed } from "../contract/played.ts";
import { click } from "../input/hint-gesture.ts";
import { LEFT_BUTTON, RIGHT_BUTTON } from "../input/pointer.ts";
import { randomUpto } from "../random/index.ts";
import { nothingToDeduce } from "../solve/hint-finishes.ts";

export interface FakeParams {
  target: number;
}
export interface FakeState {
  count: number;
  target: number;
}
/** Moves are plain strings ⇒ JSON-safe ⇒ no serializeMove needed.
 * `dec` exists so hint tests have an off-plan move available. */
export type FakeMove = "inc" | "dec" | "solve";

export interface FakeDrawState {
  tileSize: number;
  /** Incremented every time `redraw` is called. */
  redrawCalls: number;
  /** The drawstate's identity counter, copied from a module-local
   * monotonic at construction. Lets a test prove that
   * `canvasCleared`/`forceRedraw` recreated the drawstate (rather
   * than mutating it in place). */
  instance: number;
}

/** The codec of a double nothing is played on. */
export const NOTHING_PLAYED = {
  write: () => ({}),
  read: <State>(dealt: State): State => dealt,
};

/** What a double with no notes and no cursor holds. */
export const NOTHING_AT_HAND: AtHand = { notes: null, notesMode: null, cursor: null };

let nextInstance = 0;

export const fakeGame: Game<FakeParams, FakeState, FakeMove, null, FakeDrawState> = {
  id: "__fake__",
  preferredTileSize: 10,
  deal: { finishesByDeduction: nothingToDeduce },
  input: {},
  callouts: () => [],
  animLength: () => 0,

  defaultParams: () => ({ target: 3 }),
  menu: {
    boards: [{ target: 2 }, { target: 9 }],
    title: (p) => (p.target === 2 ? "Easy" : "Hard"),
  },
  encodeParams: (p) => `t${p.target}`,
  decodeParams: (s) => {
    const m = /^t(\d+)$/.exec(s);
    if (!m) throw new Error(`bad params "${s}"`);
    return { target: Number(m[1]) };
  },
  validateParams: (p) => (p.target > 0 ? null : "Target must be positive."),
  paramConfig: [],

  newDesc: (p, rng) => {
    // Exercise the seeded RNG; desc is deterministic per (params, seed) so
    // game IDs reproduce.
    const salt = randomUpto(rng, 1000);
    return { desc: `g${p.target}-${salt}` };
  },
  newState: (p, desc) =>
    descValue(
      /^g\d+-\d+$/.test(desc)
        ? { ok: true, value: { count: 0, target: p.target } }
        : { ok: false, error: DESC_MALFORMED },
    ),
  played: {
    write: (_dealt, s) => playedOf({ count: s.count === 0 ? [] : [s.count] }),
    read: (dealt, played) =>
      readPlayed(played, (layer) => ({ ...dealt, count: layer("count")[0] ?? 0 })),
  },
  newUi: () => null,
  atHand: () => NOTHING_AT_HAND,

  interpretMove: (_s, _ui, _ds, _p, button) =>
    button === LEFT_BUTTON ? "inc" : button === RIGHT_BUTTON ? "dec" : null,
  executeMove: (s, m) =>
    m === "inc"
      ? { count: s.count + 1, target: s.target }
      : m === "dec"
        ? { count: s.count - 1, target: s.target }
        : { count: s.target, target: s.target },

  status: (s) => (s.count >= s.target ? "solved" : "ongoing"),
  solve: () => ({ ok: true, move: "solve" }),
  hint: {
    // The hint plan is the full remaining path to the target, one `inc`
    // per step, each narrated for the count it applies to — the
    // smallest game exercising the midend's plan store/advance/drop.
    // Never asked about a solved board: the midend refuses that itself.
    plan: (s) =>
      s.count >= s.target
        ? { ok: false, error: DEDUCTION_EXHAUSTED }
        : {
            ok: true,
            steps: Array.from({ length: s.target - s.count }, (_, i) => ({
              move: "inc" as FakeMove,
              rung: "inc",
              explanation: `Increment the counter to ${s.count + i + 1}`,
            })),
          },
    // `inc` always lands exactly where the plan expects (one step has
    // exactly one shape), so it completes the current step; anything
    // else deviates.
    keepTrack: (m) => (m === "inc" ? "completed" : "off"),
    rungs: ["inc"],
    marks: { roles: {} },
    // A left click is `inc`, the only move a plan asks for.
    play: { gesture: () => [click({ x: 0, y: 0 })] },
  },
  textFormat: (s) => `count=${s.count}`,
  statusParts: (s) => [`count ${s.count}/${s.target}`],

  colors: () => [
    [1, 1, 1],
    [0, 0, 0],
  ],
  computeSize: (p, tile) => ({ w: p.target * tile, h: tile }),

  newDrawState: (_s, tileSize) => ({
    tileSize,
    redrawCalls: 0,
    instance: nextInstance++,
  }),
  // Paints nothing, so every op a midend test records is the engine's own. It
  // has one element to light, as every game has some: a win flash that is
  // asked about nothing ends at its first frame.
  redraw: (_dr, ds, frame) => {
    const { flash } = frame;
    ds.redrawCalls += 1;
    flash.win(0);
  },
};
