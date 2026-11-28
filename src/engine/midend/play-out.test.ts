import { describe, expect, it } from "vitest";
import type { HintResult } from "../contract/game.ts";
import { DEDUCTION_EXHAUSTED } from "../contract/hint-refusal.ts";
import { driveMidend } from "../testing/drive-midend.ts";
import { type FakeMove, type FakeState, fakeGame } from "../testing/fake-game.ts";

const BOARD = "t3:g3-1";

/** The fake game, its hint planning one `move` at a time. */
function hinting(plan: (s: FakeState) => HintResult<FakeMove>) {
  return { ...fakeGame, hint: { ...fakeGame.hint, plan } };
}

const one = (move: FakeMove): HintResult<FakeMove> => ({
  ok: true,
  steps: [{ move, rung: "inc", explanation: "One more" }],
});

describe("Midend.playOut", () => {
  it("plays the hint's own moves to the solved board", () => {
    const { midend, last } = driveMidend(fakeGame);
    midend.newGameFromId(BOARD);
    expect(midend.playOut()).toBeNull();
    // Solve would be one move, and "solved-with-help".
    expect(last("game-state-change")).toMatchObject({
      status: "solved",
      totalMoves: 3,
    });
  });

  it("is told of once, at rest, with no win flash", () => {
    const { midend, notes, timerActive } = driveMidend({
      ...fakeGame,
      animLength: () => 1,
    });
    midend.newGameFromId(BOARD);
    notes.length = 0;
    midend.playOut();
    const told = notes.filter((n) => n.type === "game-state-change");
    expect(told.map((n) => n.status)).toEqual(["solved"]);
    expect(midend.currentAnimationMs()).toBe(0);
    expect(timerActive()).toBe(false);
  });

  it("leaves what the hint refuses to Solve, keeping the hint's moves", () => {
    const { midend, last } = driveMidend(
      hinting((s) =>
        s.count < 2 ? one("inc") : { ok: false, error: DEDUCTION_EXHAUSTED },
      ),
    );
    midend.newGameFromId(BOARD);
    expect(midend.playOut()).toBeNull();
    expect(last("game-state-change")).toMatchObject({
      status: "solved-with-help",
      totalMoves: 3,
    });
  });

  it("ends a hint that goes round in a circle", () => {
    const { midend, last } = driveMidend(
      hinting((s) => one(s.count === 0 ? "inc" : "dec")),
    );
    midend.newGameFromId(BOARD);
    expect(midend.playOut()).toBeNull();
    expect(last("game-state-change")?.status).toBe("solved-with-help");
  });

  it("goes back to the start to Solve a game its hint lost", () => {
    const { midend, last } = driveMidend({
      ...hinting(() => one("dec")),
      status: (s) =>
        s.count < -1 ? "lost" : s.count >= s.target ? "solved" : "ongoing",
    });
    midend.newGameFromId(BOARD);
    expect(midend.playOut()).toBeNull();
    expect(last("game-state-change")).toMatchObject({
      status: "solved-with-help",
      totalMoves: 1,
    });
  });

  it("says why where Solve refuses too", () => {
    const { midend, last } = driveMidend({
      ...hinting(() => ({ ok: false, error: DEDUCTION_EXHAUSTED })),
      solve: () => ({ ok: false, error: DEDUCTION_EXHAUSTED }) as never,
    });
    midend.newGameFromId(BOARD);
    expect(midend.playOut()).toBe(DEDUCTION_EXHAUSTED);
    expect(last("game-state-change")?.status).toBe("ongoing");
  });
});
