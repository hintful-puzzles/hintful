/**
 * The description's hint and deal, its planner `pushes` and `deal.unplay`,
 * held to the hand-written ones until the flip deletes both this and those
 * (task 3.6 of `pieces-and-a-mover-games-from-their-descriptions`): along a
 * walk that follows the hand-written hint on dealt boards, each says the same
 * push, by the same rung, in the same words, and refuses where the other
 * does; and from one seed the two deal the same level.
 */

import { describe, expect, it } from "vitest";
import type { HintResult } from "../../engine/contract/game.ts";
import type { PositionState } from "../../engine/position/board.ts";
import { positionGame } from "../../engine/position/game.ts";
import { randomNew } from "../../engine/random/index.ts";
import * as sokoban from "../../generated/games/sokoban/sokoban.compiled.ts";
import { newSokobanDesc } from "./generator.ts";
import { hint } from "./hint.ts";
import { executeMove, sokobanGame } from "./index.ts";
import { type SokobanMove, type SokobanState, status } from "./state.ts";

// The description has no legend until it is born, which no hint reads.
const described = positionGame("sokoban", {
  ...sokoban,
  play: { ...sokoban.play, hintMarks: {} },
} as never);
const told = described.hint;
if (told === undefined) throw new Error("sokoban: the description has no hint");

type Described = PositionState<sokoban.Position, sokoban.Dealt>;

/** A step as both hints can be read: the push by its piece and the square it
 * goes onto, the rung (a run's three as one), and the words. */
function readHand(w: number, r: HintResult<SokobanMove, unknown, string>) {
  if (!r.ok) return { refused: r.error };
  return {
    steps: r.steps.map((s) => {
      const m = s.move;
      if (m.type !== "push") throw new Error("a hint of no push");
      const o = m.y * w + m.x;
      return { o, t: o + m.dy * w + m.dx, rung: s.rung, text: s.explanation };
    }),
  };
}

function readDescribed(r: ReturnType<typeof told.plan>) {
  if (!r.ok) return { refused: r.error };
  return {
    steps: r.steps.map((s) => {
      const m = s.move as { move: string; o: number; t: number };
      if (m.move !== "push") throw new Error("a hint of no push");
      const rung = s.rung.startsWith("run") ? "run" : s.rung;
      return { o: m.o, t: m.t, rung, text: s.explanation };
    }),
  };
}

const SIZES: readonly (readonly [number, number])[] = [
  [6, 6],
  [8, 7],
  [10, 12],
];

describe("the description's pushes against the hand-written hint", () => {
  it("says the same push, rung and words at every step of a walk", () => {
    let steps = 0;
    const rungs = new Set<string>();
    for (const [w, h] of SIZES)
      for (let n = 0; n < 8; n++) {
        const params = sokobanGame.decodeParams(`${w}x${h}`);
        const { desc } = newSokobanDesc(params, randomNew(`pushes-${w}-${h}-${n}`));
        let hand: SokobanState = sokobanGame.newState(params, desc);
        let mine = described.newState(
          described.decodeParams(`${w}x${h}`),
          desc,
        ) as Described;
        for (let k = 0; k < 200 && status(hand) === "ongoing"; k++) {
          const handHint = hint(hand);
          const myHint = told.plan(mine);
          expect(readDescribed(myHint), `${w}x${h}:${desc} step ${k}`).toEqual(
            readHand(w, handHint),
          );
          if (!handHint.ok || !myHint.ok) break;
          steps++;
          rungs.add(handHint.steps[0].rung);
          hand = executeMove(hand, handHint.steps[0].move);
          mine = described.executeMove(mine, myHint.steps[0].move) as Described;
        }
      }
    // 329 steps on 2026-12-10, every rung but `alsoThese`.
    expect(steps).toBeGreaterThan(300);
    expect(rungs.size).toBeGreaterThan(8);
  });
});

describe("the description's deal against the hand-written one", () => {
  it("unplays the same level from the same seed", () => {
    let levels = 0;
    for (const [w, h] of [
      [4, 4],
      [5, 4],
      [6, 6],
      [8, 7],
      [10, 12],
      [12, 16],
      [16, 20],
    ])
      for (let n = 0; n < 6; n++) {
        const seed = `unplay-${w}-${h}-${n}`;
        const hand = newSokobanDesc(
          sokobanGame.decodeParams(`${w}x${h}`),
          randomNew(seed),
        );
        const mine = described.newDesc(
          described.decodeParams(`${w}x${h}`),
          randomNew(seed),
        );
        expect(mine.desc, seed).toBe(hand.desc);
        levels++;
      }
    expect(levels).toBe(42);
  });
});
