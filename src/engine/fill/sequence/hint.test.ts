/**
 * The hint of a board numbered along one path (`hint.ts`), on the
 * `winding` fixture: every step's numbers are the answer's, a plan walked to
 * the end finishes the board, and each technique is reached by some board.
 */

import { describe, expect, it } from "vitest";
import * as pacing from "../../../generated/engine/testing/fixtures/pacing/pacing.compiled.ts";
import * as stepping from "../../../generated/engine/testing/fixtures/winding/winding.compiled.ts";
import { stepMarks } from "../../contract/hint-words.ts";
import { NO_FLASH } from "../../render/win-wave.ts";
import { seeded } from "../../testing/dealt.ts";
import { RecordingDrawing } from "../../testing/recording-drawing.ts";
import { DEFAULT_BACKGROUND } from "../../testing/render-scenario.ts";
import type { FillBoard } from "../board.ts";
import { fillGame } from "../game.ts";
import { ROUTE_PATH } from "../marks.ts";
import { solveBoard } from "../solving.ts";
import { SEQUENCE_RUNGS, sequenceHint } from "./hint.ts";
import { readPath } from "./premises.ts";
import { runRoutes, runsOf } from "./runs.ts";
import { positionsOf, sequenceFacts } from "./sequence.ts";

const game = fillGame("winding", stepping);
const { sequence } = stepping.play;
const planner = sequenceHint(stepping, sequence);

/** Boards that between them reach every technique, by params and seed. */
const BOARDS = [
  ["5x5mCde", "h0"],
  ["5x5mSdn", "h5"],
  ["5x5mSdn", "h7"],
  ["5x5mCdh", "h0"],
  ["5x5mCdh", "h2"],
  ["5x5mCdh", "h3"],
  ["5x5mSdh", "h1"],
  ["6x6mFdn", "h0"],
  ["6x6mFdn", "h1"],
  ["6x6mFdt", "h3"],
  ["5x5mCKdh", "a"],
  ["5x5mCKdh", "b"],
  ["5x5mCKdh", "c"],
  ["5x5mCKdh", "d"],
] as const;

function dealt(params: string, seed: string): FillBoard {
  const p = game.decodeParams(params);
  return seeded(game, p, seed).state;
}

const solutionOf = (board: FillBoard) =>
  solveBoard(stepping, board, stepping.tiers.length - 1).values;

/** Every board on the walk from `start`, with the steps each plan showed. */
function walk(start: FillBoard) {
  const answer = solutionOf(start);
  let board = start;
  const shown: { board: FillBoard; step: ReturnType<typeof stepsOf>[number] }[] = [];
  for (let round = 0; round < 80 && game.status(board) !== "solved"; round++) {
    for (const step of stepsOf(board)) {
      shown.push({ board, step });
      const { set = [] } = step.move as { set?: number[] };
      for (let i = 0; i < set.length; i += 2)
        expect(set[i + 1], step.explanation).toBe(answer[set[i]]);
      board = game.executeMove(board, step.move);
    }
  }
  return { board, shown };
}

function stepsOf(board: FillBoard) {
  const plan = planner.plan(board);
  if (!plan.ok) throw new Error("the planner ran dry");
  return plan.steps;
}

describe("a numbered path's hint", () => {
  const walks = BOARDS.map(([params, seed]) => walk(dealt(params, seed)));

  it("places the answer's numbers until the board is solved", () => {
    for (const { board } of walks) expect(game.status(board)).toBe("solved");
  });

  it("reaches every technique, the arrowed ones on a framed board and the links' on a linked one", () => {
    const reached = new Set(walks.flatMap((w) => w.shown.map((s) => s.step.rung)));
    expect([...reached].sort()).toEqual([...SEQUENCE_RUNGS].sort());
  });

  it("says each step about the square it rings", () => {
    for (const { shown } of walks)
      for (const { step } of shown) {
        expect(step.explanation).toMatch(/[.]$/);
        expect(step.words).toBeDefined();
      }
  });

  it("carries a run it began on, each step joined to the one before", () => {
    let joins = 0;
    for (const [params, seed] of BOARDS) {
      const board = dealt(params, seed);
      const held = new Set(board.values);
      /** The numbers of the journey so far, and those on the board before it. */
      let journey: number[] = [];
      let before = new Set(held);
      for (const step of stepsOf(board)) {
        const { set = [] } = step.move as { set?: number[] };
        if (step.continuesPrevious) joins++;
        else {
          journey = [];
          before = new Set(held);
        }
        for (let i = 1; i < set.length; i += 2) {
          journey.push(set[i]);
          held.add(set[i]);
        }
        // One run: no number on the board between any two of the journey's.
        for (let n = Math.min(...journey); n <= Math.max(...journey); n++)
          expect(before.has(n), step.explanation).toBe(false);
      }
    }
    expect(joins).toBeGreaterThan(0);
  });

  it("draws a whole run's route through the rings", () => {
    const whole = walks.flatMap((w) => w.shown).find((s) => s.step.rung === "wholeRun");
    if (!whole) throw new Error("no whole run");
    const route = stepMarks(whole.step).of("ring", ROUTE_PATH);
    expect(route.length).toBeGreaterThan(2);
    const rings = (hint?: typeof whole.step) => {
      const ts = 36;
      const ds = game.newDrawState(whole.board, ts);
      const dr = new RecordingDrawing(game.colors(DEFAULT_BACKGROUND));
      game.redraw(dr, ds, {
        prev: null,
        state: whole.board,
        dir: 1,
        ui: game.newUi(whole.board),
        animTime: 0,
        flash: NO_FLASH,
        hint,
      });
      return dr.ops.filter((o) => o.op === "ring").length;
    };
    const { set = [] } = whole.step.move as { set?: number[] };
    expect(rings(whole.step) - rings(undefined)).toBeGreaterThanOrEqual(set.length / 2);
  });

  it("shrinks a whole run as the player places it a number at a time", () => {
    const whole = walks
      .flatMap((w) => w.shown)
      .find(
        (s) =>
          s.step.rung === "wholeRun" &&
          (s.step.move as { set: number[] }).set.length >= 4,
      );
    if (!whole) throw new Error("no whole run of two numbers");
    const { set } = whole.step.move as { set: number[] };
    const step = { ...whole.step };
    const one = { set: set.slice(0, 2) };
    expect(planner.keepTrack(one, step, whole.board)).toBe("onTrack");
    expect((step.move as { set: number[] }).set).toEqual(set.slice(2));
    expect(planner.keepTrack({ set: [set[0], set[1] + 1] }, step, whole.board)).toBe(
      "off",
    );
  });

  it("is done with a run of two at the first, where a line fills in the second", () => {
    const pair = walks
      .flatMap((w) => w.shown)
      .find(
        (s) =>
          s.step.rung === "wholeRun" &&
          (s.step.move as { set: number[] }).set.length === 4,
      );
    if (!pair) throw new Error("no whole run of two numbers");
    const { set } = pair.step.move as { set: number[] };
    const lined = game.executeMove(pair.board, { join: [set[0], set[2]] });
    const one = { set: set.slice(0, 2) };
    expect(game.executeMove(lined, one).values[set[2]]).toBe(set[3]);
    expect(planner.keepTrack(one, { ...pair.step }, lined)).toBe("completed");
    expect(planner.keepTrack(one, { ...pair.step }, pair.board)).toBe("onTrack");
  });
});

describe("a run's routes", () => {
  it("each step from the number before the run to the number after it", () => {
    let checked = 0;
    for (const [params, seed] of BOARDS) {
      const board = dealt(params, seed);
      const f = sequenceFacts(stepping, board);
      const read = readPath(f, board.values, positionsOf(board.values, f));
      for (const run of runsOf(read)) {
        if (!run.a || !run.b || run.hi - run.lo >= 8) continue;
        for (const route of runRoutes(read, run, [], { limit: 30 }) ?? []) {
          const walk = [run.a.cell, ...route, run.b.cell];
          for (let i = 1; i < walk.length; i++)
            expect(f.steps[walk[i - 1]]).toContain(walk[i]);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("a numbered path with no arrows, on the `pacing` fixture", () => {
  it("is solved by following the hint, with no arrow's step to word", () => {
    const paced = fillGame("pacing", pacing);
    let board = seeded(paced, paced.defaultParams(), "pacing-hint").state;
    for (let round = 0; round < 80 && paced.status(board) !== "solved"; round++) {
      const plan = paced.hint.plan(board, undefined, paced.newUi(board));
      if (!plan.ok) throw new Error(`no hint: ${plan.error}`);
      for (const step of plan.steps) board = paced.executeMove(board, step.move);
    }
    expect(paced.status(board)).toBe("solved");
  });
});
