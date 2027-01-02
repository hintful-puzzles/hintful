/**
 * A technique no hint speaks is one the description should not state: what it
 * concludes is known before it is asked, and a deduction of the known tells a
 * player nothing. A cases file excuses a rung from its pin with a reason
 * (`hint.unreached`), and this holds each excuse given to a technique of the
 * game's own to what a reason cannot talk round: the solver, which starts from
 * the marks the engine seeds, takes the technique on a dealt board.
 *
 * A technique taken from a library by name (`use:`) is spoken by the games
 * whose boards come to it. A technique that states no sentence is a check of
 * the solver's, and a rung that is no technique (the notes' own, spoken under
 * one way of taking notes) is the notes'. None of these is this guard's.
 */
import { describe, expect, it } from "vitest";
import type { FillBoard } from "../engine/fill/board.ts";
import { capsOf, marksOf } from "../engine/fill/solving.ts";
import { ladderTechniques, runLadder } from "../engine/solve/ladder-runtime.ts";
import { stepBudget } from "../engine/solve/step-budget.ts";
import { BORN_GAMES } from "../engine/testing/born-games.ts";
import { dealt } from "../engine/testing/dealt.ts";
import { parseGameCases } from "../engine/testing/game-cases.ts";
import { gatePresets } from "../engine/testing/hint-games.ts";

interface Stated {
  readonly id?: string;
  readonly as?: string;
  readonly use?: string;
  /** Its words: one with no sentence is the solver's alone. */
  readonly says?: { readonly look?: unknown; readonly move?: unknown };
}

/** Whether a technique is stated to say nothing. */
const silent = ({ says }: Stated): boolean =>
  says !== undefined && says.look === undefined && says.move === undefined;

/** The excused techniques with a sentence a game's own description states. */
const EXCUSED = BORN_GAMES.flatMap((born) => {
  if (born.cases === null || born.planning) return [];
  const { hint } = parseGameCases(born.cases.text, born.cases.path);
  const own = ((born.description["techniques"] ?? []) as readonly Stated[]).filter(
    (t) => t.use === undefined && !silent(t),
  );
  return Object.keys(hint?.unreached ?? {}).flatMap((rung) => {
    const stated = own.find((t) => (t.id ?? t.as) === rung);
    return stated === undefined ? [] : [{ born, rung }];
  });
});

const BOARDS = 6;

describe("a technique excused from its pin", () => {
  it("is found where games excuse one", () => {
    expect(EXCUSED.length).toBeGreaterThan(0);
  });

  for (const { born, rung } of EXCUSED)
    it(`${born.id}: the solver takes ${rung}`, () => {
      const module = born.compiled as unknown as Parameters<typeof marksOf>[0];
      const top = (born.compiled["tiers"] as readonly string[]).length - 1;
      let fired = 0;
      let boards = 0;
      for (const { params } of gatePresets(born.game))
        for (let n = 0; n < BOARDS && fired === 0; n++) {
          const board = born.game.newState(
            params,
            dealt(born.game, params, n).desc,
          ) as FillBoard;
          const { marks, entries } = marksOf(module, board);
          marks.budget = stepBudget(born.id);
          const firings = new Map<string, number>();
          runLadder(marks, ladderTechniques(marks, entries, capsOf(module, top), {}), {
            firings,
          });
          boards++;
          fired += firings.get(rung) ?? 0;
        }
      expect(
        fired,
        `${rung} concluded nothing on ${boards} boards: what it says is known ` +
          "before it is asked, so remove it from the description " +
          '(docs/hints.md § "Every step brings the player closer")',
      ).toBeGreaterThan(0);
    });
});
