/**
 * The planner `untangles`, on the `webbing` fixture: a walk of its hints
 * solves a dealt board, each step's drag lands where the step asks at the
 * sizes where a drop is not exact, and a drop that leaves the point's lines
 * crossing other ones is off the plan. It was first held to the hand-written
 * Untangle's hint, step by step along walks of dealt boards
 * (`untangle-from-its-description` design § "The planner `untangles`").
 */

import { describe, expect, it } from "vitest";
import * as webbing from "../../generated/engine/testing/fixtures/webbing/webbing.compiled.ts";
import { stepMarks } from "../contract/hint-words.ts";
import { Midend } from "../midend/midend.ts";
import { CROSSING, circleOf, linesOf, POINT, SPOT } from "../points/points.ts";
import { untanglePlan } from "../points/untangle.ts";
import { randomNew } from "../random/index.ts";
import { positionGame } from "./game.ts";

const game = positionGame("webbing", webbing);
const { hint } = game;
if (hint?.keepTrack === undefined) throw new Error("webbing: no hint");
const { keepTrack } = hint;

/** A dealt board of `n` points, walked by its hints to the finish, with each
 * step it was told. */
function walk(n: number, seed: string) {
  const params = game.decodeParams(`${n}`);
  const { desc, aux } = game.newDesc(params, randomNew(seed));
  let s = game.newState(params, desc);
  const steps = [];
  for (let asks = 0; asks < 40 && game.status(s) !== "solved"; asks++) {
    const res = hint?.plan(s, aux, game.newUi(s));
    if (!res?.ok) throw new Error(res?.error);
    for (const step of res.steps) {
      steps.push({ step, state: s });
      s = game.executeMove(s, step.move);
    }
  }
  expect(game.status(s)).toBe("solved");
  return steps;
}

describe("the hint", () => {
  const steps = [walk(6, "a"), walk(10, "b"), walk(15, "c")].flat();

  it("tells a move on its own and a journey's legs", () => {
    const rungs = new Set(steps.map(({ step }) => step.rung));
    expect(rungs).toContain("clear");
    expect(rungs).toContain("journeyFirst");
    expect(rungs).toContain("journeyLast");
    for (const { step } of steps) {
      const later = step.rung === "journeyNext" || step.rung === "journeyLast";
      expect(step.continuesPrevious === true, step.explanation).toBe(later);
    }
  });

  it("rings the point and its spot, and each crossing it says it clears", () => {
    let outlined = 0;
    for (const { step } of steps) {
      const marks = stepMarks(step);
      expect(marks.of("ring", SPOT)).toHaveLength(1);
      expect(marks.of("ring", POINT).length).toBeGreaterThan(0);
      outlined += marks.of("outline", CROSSING).length;
    }
    expect(outlined).toBeGreaterThan(0);
  });

  it("stops where no move helps on lines that cannot be drawn apart", () => {
    // Five points each joined to the other four.
    const lines = linesOf(
      [0, 1, 2, 3, 4].map((a) => [0, 1, 2, 3, 4].filter((b) => b !== a)),
    );
    let pts = circleOf(5, 3);
    let plan = untanglePlan({ n: 5, w: 3, lines, pts });
    for (let asks = 0; asks < 20 && plan !== null; asks++) {
      for (const { point, spot } of plan) pts = pts.with(point, spot[0]);
      plan = untanglePlan({ n: 5, w: 3, lines, pts });
    }
    expect(plan).toBeNull();
  });

  it("is followed by a drop beside the spot, and not by one away from it", () => {
    const { step, state } = steps[0];
    const move = step.move as unknown as Record<"p" | "px" | "py" | "pd", number>;
    const drop = (dx: number, p = move.p) =>
      keepTrack(
        {
          move: "place",
          p,
          px: move.px * 64 + dx * move.pd,
          py: move.py * 64,
          pd: move.pd * 64,
        } as never,
        step,
        state,
      );
    expect(drop(0)).toBe("completed");
    // A sixty-fourth of a unit is within half a pixel at any tile size.
    expect(drop(1)).toBe("completed");
    expect(drop(64)).toBe("off");
    expect(drop(0, (move.p + 1) % state.board.w)).toBe("off");
  });
});

/** Boards whose walk, with spots left where the search found them, asks for a
 * drop that changes the moved point's crossings (`untangle-landing.test.ts`,
 * found by walking 150 generated boards at each size). */
const DESCS = [
  "0-1,0-5,0-9,1-2,1-5,2-6,2-8,2-9,3-4,3-5,3-7,4-7,4-9,5-8,6-7,6-8,6-9,7-8",
  "0-2,0-5,0-6,0-7,1-2,1-4,1-6,2-4,2-5,3-6,3-7,3-9,4-6,5-8,7-8,7-9,8-9",
];

describe("a hint's drag", () => {
  // 16 px is the smallest tile the spots are planned for, and 23 shares no
  // factor with the laid circle's 64ths.
  it.each([16, 23])("lands where its step asks at tile %i, snapped or not", (ts) => {
    for (const snap of [false, true]) {
      for (const desc of DESCS) {
        const midend = new Midend(game);
        expect(midend.newGameFromId(`10:${desc}`)).toBeNull();
        midend.setPreferences({ "snap-to-grid": snap });
        const side = Math.floor(Math.sqrt(30)) * ts;
        expect(midend.size({ w: side, h: side })).toEqual({ w: side, h: side });
        let played = 0;
        // `executeHint` throws at a drop that does not complete its step.
        while (played < 300 && midend.executeHint() === null) played++;
        expect(played).toBeGreaterThan(0);
        expect(midend.executeHint()).not.toBeNull();
      }
    }
  });
});
