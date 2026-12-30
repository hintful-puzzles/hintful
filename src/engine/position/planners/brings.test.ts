/**
 * The planner `brings`, on the `stopping` fixture: what it says of each slide of
 * a line is so when the line is played, and it holds the compiled move to go
 * where planned.
 */

import { describe, expect, it } from "vitest";
import * as stopping from "../../../generated/engine/testing/fixtures/stopping/stopping.compiled.ts";
import { NO_SOLUTION_FROM_HERE } from "../../contract/solve-failure.ts";
import { randomNew } from "../../random/index.ts";
import { positionGame } from "../game.ts";
import { floorOf, slidesFrom } from "../movers.ts";
import { toldOf } from "./brings.ts";

const game = positionGame("stopping", stopping);

const dealt = (params: string, seed: string) => {
  const p = game.decodeParams(params);
  return game.newState(p, game.newDesc(p, randomNew(seed)).desc);
};

describe("a hint that brings the marked mover to its goal", () => {
  it("solves each board in its fewest moves, asked afresh at each", () => {
    for (let i = 0; i < 12; i++) {
      let s = dealt("6x6p3m5", `hint-${i}`);
      for (let left = game.moveTarget?.of(s)?.moves ?? 0; left > 0; left--) {
        expect(game.status(s)).toBe("ongoing");
        // A game of its own plans with no line kept from the step before.
        const plan = positionGame("stopping", stopping).hint.plan(s);
        if (!plan.ok) throw new Error("no hint");
        s = game.executeMove(s, plan.steps[0].move);
      }
      expect(game.status(s)).toBe("solved");
    }
  });

  it("is Solve's line, from where the player is", () => {
    const s = dealt("6x6p2m4", "solve");
    const solved = game.solve?.(s, s);
    if (!solved?.ok) throw new Error("no line");
    expect(game.status(game.executeMove(s, solved.move))).toBe("solved");
  });

  it("throws where the compiled move does not stop where planned", () => {
    const short: typeof stopping = {
      ...stopping,
      rules: (...on) => {
        const rules = stopping.rules(...on);
        return { ...rules, play: (p) => p };
      },
    };
    const bent = positionGame("stopping", short);
    expect(() => bent.hint.plan(dealt("6x6p2m4", "bent"))).toThrow(
      "does not stop where planned",
    );
  });
});

describe("what is said of a slide", () => {
  /** What the first slide of the line of `slides` (mover and way) is told by, on
   * a row of `w` with a second row under it, the movers on `at`. */
  const told = (
    w: number,
    at: readonly number[],
    slides: readonly [number, number][],
  ) => {
    const floor = floorOf(new Int32Array(2 * w), w, 2);
    const before = [at];
    const line = slides.map(([mover, way]) => {
      const now = before[before.length - 1];
      const s = slidesFrom(floor, now).find((o) => o.mover === mover && o.way === way);
      if (s === undefined) throw new Error("no such slide");
      before.push(now.with(mover, s.to));
      return s;
    });
    return toldOf(floor, { line, before });
  };

  it("is where the mover that it stops then comes to rest", () => {
    // The other goes right to 4, and the marked one stops against it on 3.
    expect(
      told(
        5,
        [0, 2],
        [
          [1, 1],
          [0, 1],
        ],
      ),
    ).toEqual([
      {
        left: 2,
        slides: 1,
        way: "right",
        lands: 4,
        role: "stop",
        rests: 4,
        helps: 0,
        there: 3,
        later: false,
        continues: false,
      },
    ]);
  });

  it("goes on over the walk, and only as far as no other mover is sent", () => {
    const read = (...of: Parameters<typeof told>) =>
      told(...of).map(({ role, slides, later, continues }) => ({
        role,
        slides,
        later,
        continues,
      }));
    // The other comes back along the row and leaves it, for the marked one to
    // run through both the squares it stood on.
    expect(
      read(
        5,
        [0, 4],
        [
          [1, 3],
          [1, 2],
          [0, 1],
        ],
      ),
    ).toEqual([
      { role: "clear", slides: 2, later: false, continues: false },
      { role: "clear", slides: 1, later: false, continues: true },
    ]);
    // The marked one goes to the end and back, and the other then comes up to
    // the end: it stood in no one's way but where its own walk took it.
    expect(
      read(
        5,
        [0, 9],
        [
          [0, 1],
          [0, 3],
          [1, 0],
          [0, 1],
        ],
      ),
    ).toEqual([
      { role: "goal", slides: 3, later: true, continues: false },
      { role: "goal", slides: 2, later: true, continues: true },
    ]);
    // It goes down, and along once the other is off that row.
    expect(
      read(
        5,
        [0, 9],
        [
          [0, 2],
          [1, 0],
          [0, 1],
        ],
      ),
    ).toEqual([{ role: "goal", slides: 2, later: true, continues: false }]);
  });

  it("is later where another slide comes before the one that it stops", () => {
    // The other goes right; the marked one goes down, and only then up and right.
    const [first] = told(
      5,
      [0, 2],
      [
        [1, 1],
        [0, 2],
        [0, 0],
        [0, 1],
      ],
    );
    expect(first).toMatchObject({ role: "stop", later: true, there: 3 });
  });
});

describe("a position the goal cannot be reached from", () => {
  it("is refused by the hint, and proved to have no solution", () => {
    // Wandered into by sliding at random: no mover can stop the marked one there.
    const p = game.decodeParams("5x5p2m3");
    const lost = game.newState(p, "4,4,4,1,3,1,0010032002002000010001000");
    expect(game.mistakes?.noSolution?.(lost)).toBe(true);
    expect(game.hint.plan(lost)).toEqual({ ok: false, error: NO_SOLUTION_FROM_HERE });
    expect(game.mistakes?.noSolution?.(dealt("5x5p2m3", "won"))).toBe(false);
  });
});
