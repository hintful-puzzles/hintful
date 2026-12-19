/**
 * The cells a game refuses because no board of that size needs the tier asked
 * for (`engine-difficulty` spec, "An unbindable tier is refused, not silently
 * downgraded"), and what each owes.
 *
 * A refusal of this kind is a claim of absence, and a claim of absence is
 * only as good as the search behind it. Upstream's table for Group refused
 * two cells that deal a board at once, and it was right about the rest. So a
 * cell is held to three things: it is refused when a board is to be dealt; it
 * is accepted when a board arrives with its desc, since boards dealt under the
 * old label are in saved games and shared IDs; and the generator, asked
 * anyway, finds none in {@link ABSENT_TRIES} tries.
 *
 * **The run-out is the slow tier's, and its power is stated, not assumed.**
 * The tries are that many boards built and thrown away, the same number in
 * every game, and a tier found once in `n` tries survives them with chance
 * about `e^(-tries/n)`: they miss a tier found once in 17,000 one time in
 * twenty. A cell whose boards are rarer than that passes this while not being
 * absent. Group's 6x6 Tricky is found once in 48,000 and was caught by a
 * count over 380,000, so a cell first gets a count that large, and this keeps
 * the answer from drifting when a solver changes.
 *
 * `scripts/checks/tier-walk.test.ts` finds the cells; this pins them.
 *
 * Dev/test-only; never imported by production code.
 */
import { describe, expect, it } from "vitest";
import {
  cappedSolveFor,
  type DifficultyContract,
  difficultyTiers,
  lowestSolvingCap,
  tierOf,
} from "../contract/difficulty.ts";
import type { ParamConfigItem } from "../contract/game.ts";
import { RetryLimitExceeded, underDealTries } from "../contract/retry-limit.ts";
import { paramsError } from "../game-id/params.ts";
import { type RandomState, randomNew } from "../random/index.ts";
import { dealRare } from "./dealt.ts";
import { deepBudget, itSlow } from "./slow.ts";

interface DealingGame<Params> {
  /** Heads each block's title, so a run filtered to the game finds it. */
  readonly id: string;
  paramConfig: readonly ParamConfigItem<Params>[];
  validateParams?(p: Params, full: boolean): string | null;
  decodeParams(s: string): Params;
  newDesc(p: Params, rng: RandomState): { desc: string };
}

/** The tries an absent cell is searched for a board, in every game. */
const ABSENT_TRIES = 50_000;

/**
 * Hold each of `cells` to dealing a board that needs the tier it asks for:
 * the lowest cap that solves it is that tier. For the cells beside a refusal,
 * and for a tier rare at its size. `deals` boards a cell, from fixed seeds, in
 * the game's deep tier, and one in CI, whose first board holds the rule
 * (`deepBudget`).
 *
 * `seldom` is for the cells whose board takes seconds to find: one board
 * each, in the slow tier.
 */
export function describeDealtTiers<Params>(
  game: DealingGame<Params> & {
    readonly deal: { readonly tiers?: DifficultyContract<Params> };
  },
  cells: readonly string[],
  opts: { readonly deals?: number; readonly seldom?: boolean } = {},
): void {
  const seldom = opts.seldom ?? false;
  const deals = deepBudget(1, opts.deals ?? (seldom ? 1 : 3), game.id);
  const title = `${game.id}: ${seldom ? "a tier found seldom" : "a size that carries its tier"}`;
  describe(title, () => {
    (seldom ? itSlow : it).each(cells)(
      `%s deals ${deals === 1 ? "a board" : `${deals} boards`} that need it`,
      (cell) => {
        const { tiers: difficulty } = game.deal;
        if (!difficulty) throw new Error("expected a difficulty contract");
        const p = game.decodeParams(cell);
        const tiers = difficultyTiers(game)?.length ?? 0;
        expect(paramsError(game, p, true)).toBeNull();
        for (let seed = 0; seed < deals; seed++) {
          const { desc } = dealRare(game, p, randomNew(`dealt-${cell}-${seed}`));
          expect(lowestSolvingCap(cappedSolveFor(difficulty, p, desc), tiers)).toBe(
            tierOf(game, p),
          );
        }
      },
    );
  });
}

/**
 * Hold each of `cells`, written as full params strings (`"3dh"`), to the three
 * things above. A cell in `everyAnswer` has its absence shown over every
 * answer of its size (`every-answer.ts`), a proof where the tries are a
 * sample, so the generator is not asked.
 */
export function describeAbsentTiers<Params>(
  game: DealingGame<Params>,
  cells: readonly string[],
  opts: { readonly everyAnswer?: readonly string[] } = {},
): void {
  const sampled = cells.filter((c) => !opts.everyAnswer?.includes(c));
  describe(`${game.id}: a size with no board at a tier`, () => {
    it.each(cells)("%s is refused when a board is to be dealt", (cell) => {
      expect(paramsError(game, game.decodeParams(cell), true)).toMatch(/\.$/);
    });

    it.each(cells)("%s still loads a board that arrives with its desc", (cell) => {
      expect(paramsError(game, game.decodeParams(cell), false)).toBeNull();
    });

    if (sampled.length === 0) return;
    itSlow.each(sampled)(
      `%s: the generator finds none in ${ABSENT_TRIES} tries`,
      (cell) => {
        const p = game.decodeParams(cell);
        expect(() =>
          underDealTries(ABSENT_TRIES, () =>
            game.newDesc(p, randomNew(`absent-${cell}`)),
          ),
        ).toThrow(RetryLimitExceeded);
      },
    );
  });
}
