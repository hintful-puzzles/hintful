/**
 * Cross-game guarantee: a hint that says it **found a line to the finish**
 * (`Game.hint.finds`) did, since Check & save tells the player from it that the
 * position can still be finished.
 *
 * Solve is the witness. Where such a hint has a plan, Solve asked of the same
 * position answers with moves that go on from it, not from the deal, and end
 * solved. It is asked at the deal and at positions along the hint's own line.
 */
import { describe, expect, it } from "vitest";
import { dealt } from "../engine/testing/dealt.ts";
import { gatePresets, HINT_GAMES } from "../engine/testing/hint-games.ts";

const FINDERS = HINT_GAMES.filter(([, game]) => game.hint.finds === true);

/** How many moves of the hint are made between two positions asked about, and
 * how many positions are. */
const [STRIDE, ASKED] = [4, 4];

describe("a hint that found a line to the finish", () => {
  it("is most of the games of moves that can be lost", () => {
    expect(FINDERS.length).toBeGreaterThanOrEqual(8);
  });

  for (const [id, game] of FINDERS)
    it(`${id}: plans only for a position Solve goes on to finish`, () => {
      const [{ params }] = gatePresets(game);
      const { desc, aux } = dealt(game, params, 0);
      const start = game.newState(params, desc);
      let state = start;
      let asked = 0;
      for (let n = 0; asked < ASKED && game.status(state) === "ongoing"; n++) {
        const plan = game.hint.plan(state, aux);
        if (!plan.ok) break;
        if (n % STRIDE === 0) {
          asked++;
          const solved = game.solve?.(start, state);
          if (solved?.ok !== true) throw new Error(`${id}: Solve has no answer here`);
          // A Solve that starts again from the deal says so in its move.
          expect(solved.move).not.toMatchObject({ restart: true });
          expect(game.status(game.executeMove(state, solved.move))).toBe("solved");
        }
        state = game.executeMove(state, plan.steps[0].move);
      }
      expect(asked).toBeGreaterThan(0);
    });
});
