/**
 * The search of a game of held pieces asks its rules of one piece alone, which
 * is right only where the others do nothing but block and the main piece alone
 * finishes the board (`position/journey-search.ts`). This compares it with the
 * rules on whole positions, on boards each such game deals.
 */

import { describe, expect, it } from "vitest";
import { paramsError } from "../engine/game-id/params.ts";
import { rulesetField } from "../engine/game-id/ruleset.ts";
import type { PositionState } from "../engine/position/board.ts";
import type { PositionParams } from "../engine/position/params.ts";
import type { JourneysMove } from "../engine/position/planners/journeys.ts";
import type { Layers, PositionRules } from "../engine/position/position-runtime.ts";
import { randomNew } from "../engine/random/index.ts";
import { describedSpace, type GridSpace } from "../engine/solve/describe-runtime.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { byRules, bySearch } from "../engine/testing/journey-rules.ts";

type Move = { readonly move: string };

/** What a compiled game of held pieces holds, which `BORN_GAMES` erases. */
interface Compiled {
  readonly planner: JourneysMove;
  readonly play: PositionParams;
  readonly units: readonly string[];
  rules(
    sp: GridSpace,
    dealt: unknown,
    variations: readonly string[],
  ): PositionRules<Layers, Move>;
}

const GAMES = BORN_GAMES.flatMap(({ id, game, compiled }) => {
  const planner = compiled["planner"];
  return typeof planner === "object" && planner !== null && "journeys" in planner
    ? [{ id, game, compiled: compiled as unknown as Compiled }]
    : [];
});

/** Each game under each of its rulesets, or as it is where it has none. */
const PLAYED = GAMES.flatMap((g) => {
  const field = rulesetField(g.game);
  return field === null
    ? [{ ...g, ruleset: "its rules", set: () => {} }]
    : field.rulesets.map(({ name }, i) => ({
        ...g,
        ruleset: name,
        set: (p: object) => field.set(p, i),
      }));
});

const SEEDS = [0, 1, 2, 3];

describe("the search of a game of held pieces", () => {
  it("reads a real population", () => {
    expect(GAMES.length).toBeGreaterThan(0);
    // Slide's rulesets are in it.
    expect(PLAYED.length).toBeGreaterThan(GAMES.length);
  });

  it.each(PLAYED)(
    "finds what $id's rules find: $ruleset",
    ({ game, compiled, set }) => {
      const { planner, play, units } = compiled;
      // A row more than the least the ruleset takes, which may leave the pieces
      // no room. The rules are slow, so it is no larger.
      if (!("w" in play.size)) throw new Error(`${game.id}: a grid of sums of sizes`);
      const least = { w: play.size.w.min ?? 1, h: play.size.h.min ?? 1 };
      const p = { ...(game.defaultParams() as object), ...least };
      set(p);
      for (let grow = 0; paramsError(game, p, true) !== null; grow++) {
        expect(grow).toBeLessThan(10);
        if (p.w <= p.h) p.w++;
        else p.h++;
      }
      p.h++;
      expect(paramsError(game, p, true)).toBeNull();
      const fewest = SEEDS.map((seed) => {
        const { desc } = game.newDesc(p, randomNew(`journeys ${seed}`));
        const s = game.newState(p, desc) as PositionState<Layers, unknown>;
        const sp = describedSpace(units, s.board.w, s.board.h);
        const rules = compiled.rules(sp, s.board.dealt, s.board.variations);
        const found = bySearch(planner.journeys, planner.main, rules, sp, s.position);
        expect(found).toEqual(
          byRules(planner.journeys, planner.main, rules, sp, s.position),
        );
        expect(game.moveTarget?.of(s)).toEqual({ moves: found.fewest, proved: true });
        return found.fewest ?? 0;
      });
      // A board one journey finishes would compare little.
      expect(Math.max(...fewest)).toBeGreaterThan(1);
    },
  );
});
