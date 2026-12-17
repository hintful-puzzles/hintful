/**
 * The cross-game difficulty guards — the reason `TieredDeal.tiers` exists.
 *
 * The central one is cap-monotonicity (*a board solvable with the ladder capped
 * at `d` is solvable at every cap above `d`*). Where it is **false**, Check &
 * Save breaks silently on the lower tier's boards, because "solvable at Easy"
 * and "solvable at Tricky" are true statements about different code paths and
 * nothing else compares them.
 *
 * **The enrolled set is derived, not listed.** A game is tiered iff it offers a
 * difficulty choice in its custom-params form, which is the tiers a player can
 * actually pick; every such game must declare the contract, and every game
 * declaring the contract must offer such a choice. A hand-maintained list would
 * eventually go stale, and a naming convention misses games: a `DIFF_*` grep
 * does not see tiers held as a plain `difficulty: number` against a
 * `DIFFICULTY_NAMES` array. A guard blind to a game cannot fire on it.
 *
 * **The tier list is derived from the same place** (`difficultyTiers`): the
 * form's difficulty choices decide both *whether* a game is tiered and *what
 * its tiers are*, so the enrollment and the list cannot disagree either.
 */
import { describe, expect, it, vi } from "vitest";
import {
  cappedSolveFor,
  DIFFICULTY_KW,
  type DifficultyContract,
  difficultyTiers,
  lowestSolvingCap,
  tierNames,
  tierOf,
  withTier,
} from "../engine/contract/difficulty.ts";
import type { Game } from "../engine/contract/game.ts";
import { presetMenu } from "../engine/game-id/param-label.ts";
import { paramsError } from "../engine/game-id/params.ts";
import { Midend } from "../engine/midend/midend.ts";
import { getTsGame } from "../engine/midend/registry.ts";
import { randomNew } from "../engine/random/index.ts";
import * as answerSearch from "../engine/solve/answer-search.ts";
import { dealRare, dealt } from "../engine/testing/dealt.ts";
import { REGISTERED_GAMES } from "../engine/testing/enrollment.ts";
import { FIXTURE_GAMES } from "../engine/testing/fixture-games.ts";
import { firstLeaf, leafPresets, unofferedValues } from "../engine/testing/presets.ts";
import {
  itOverWholeSweep,
  SLOW_TESTS_ENABLED,
  seedBudget,
} from "../engine/testing/slow.ts";

// biome-ignore lint/suspicious/noExplicitAny: a deliberately game-agnostic probe.
type AnyGame = Game<any, any, any, any, any, any>;

interface TieredGame {
  id: string;
  game: AnyGame;
  contract: DifficultyContract<unknown>;
  /** The game's tier names — `difficultyTiers(game)`, i.e. the custom-params
   * form's own difficulty choices, which are the only copy: the list *is* what
   * the player picks from. */
  tiers: readonly string[];
}

/** Every registered game offering a difficulty choice, with its contract. */
const registered = [...REGISTERED_GAMES, ...FIXTURE_GAMES].map(([id, game]) => ({
  id,
  game,
}));

/** Each game's compiled module, by its path; a planning game's has no
 * `tiers`. */
const compiledModules = import.meta.glob<{ tiers?: readonly string[] }>(
  "../generated/games/*/*.compiled.ts",
  { eager: true },
);

/** The fixtures that state one tier. A game of one tier shows no menu, as
 * "names a described game's tiers" holds, so the menu's words are not asked
 * of these; their boards are. */
const oneTierFixtures = new Set(
  FIXTURE_GAMES.filter(([, game]) => difficultyTiers(game)?.length === 1).map(
    ([id]) => id,
  ),
);

const tiered: TieredGame[] = [];
const missingContract: string[] = [];
const contractWithoutChoice: string[] = [];

for (const { id, game } of registered) {
  const tiers = difficultyTiers(game);
  const contract = game.deal.tiers as DifficultyContract<unknown> | undefined;
  if (tiers && !contract) missingContract.push(id);
  if (contract && !tiers) contractWithoutChoice.push(id);
  if (tiers && contract) tiered.push({ id, game, contract, tiers });
}

/* **`firstLeaf` stays narrow on purpose here**, where its sibling guards read
 * `gatePresets`. The three cases below that read it — the form/contract
 * coupling, the codec round-trip and the no-mutation rule — generate no board
 * at all: they ask whether `withTier` writes a field `tierOf` and the codec can
 * read back, which is arithmetic on a params record, and any valid record
 * exercises it. Everything here that *is* about boards reads every leaf. The
 * distinction is rule 6's, from the other side: a synthesized params record is
 * the wrong input when the question is what a board carries, and the right one
 * when the question is what the contract does to a record. */

/** Every leaf preset's params, in menu order (smallest first by convention). */
const allLeaves = (game: AnyGame): unknown[] => leafPresets(game).map((e) => e.params);

/**
 * The params of a board at `tier`, or `null` when no preset's size deals one.
 *
 * The menu's own preset at the tier, which the app deals and so does every
 * sweep over `gatePresets`; else the board those sweeps deal for a tier no
 * preset holds (`unofferedValues`). A size can refuse a tier (Mathrax refuses
 * Normal and Recursive at order 3 and generates them happily above it), so
 * only a game where **no** preset's size accepts the tier is genuinely
 * ungenerable.
 */
function paramsForTier(t: TieredGame, tier: number): unknown | null {
  const presets = leafPresets(t.game);
  const own = presets.find((e) => tierOf(t.game, e.params) === tier);
  if (own !== undefined) return own.params;
  const words = t.tiers[tier];
  const unoffered = unofferedValues(t.game, presets).find(
    (v) => v.kw === DIFFICULTY_KW && v.words === words,
  );
  return unoffered?.board?.params ?? null;
}

describe("the tiered-game set is derived from the registry", () => {
  it("inspected every registered game", () => {
    // THE GUARD ON THE INSTRUMENT. Every assertion below iterates `tiered`, and
    // an empty or shrunken `tiered` makes all of them pass having checked
    // nothing. So count what was looked at, not only what offended
    // (docs/method.md § "Count what the check looked at").
    //
    // The floor is deliberately below the true count: it separates "working" from "enumerating nothing", and is not a
    // ratchet that a legitimate change would have to bump.
    expect(registered.length).toBeGreaterThan(50);
    expect(tiered.length).toBeGreaterThan(25);
  });

  it("every game offering a difficulty choice declares the contract", () => {
    expect(missingContract).toEqual([]);
  });

  it("names a described game's tiers as its description does", () => {
    // The description's `tiers` are what its techniques, a soundness listing
    // and the grading name, and the menu is what the player reads: one list,
    // read by the menu from the compiled module. This holds a game that
    // passes its menu a list of its own, which nothing else would notice.
    let looked = 0;
    for (const [path, { tiers }] of Object.entries(compiledModules)) {
      if (tiers === undefined) continue; // a planning game grades nothing
      const id = path.split("/").at(-2) ?? "";
      const game = getTsGame(id);
      expect(game, `${path}: no game registered as ${id}`).not.toBeNull();
      const menu = game === null ? null : difficultyTiers(game);
      // One tier is nothing to choose, so it has no menu.
      expect(menu, `${id}: menu against ${path}`).toEqual(
        tiers.length > 1 ? tiers : null,
      );
      looked++;
    }
    expect(looked).toBeGreaterThan(30);
  });

  it("every game declaring the contract offers a difficulty choice", () => {
    // The other direction, and it is **load-bearing**: the form is the tier
    // list's only definition, so a contract on a game with no difficulty choice
    // is a contract with *no tiers at all*, and every per-game assertion below
    // would loop zero times over it while reporting health.
    expect(contractWithoutChoice).toEqual([]);
  });
});

// A plain loop rather than `describe.each`, whose `$id` renders the id quoted
// (`'keen'`), so the title would not name the game the way every cross-game
// case does (`testing/game-scope.ts`).
for (const { id, game, contract, tiers } of tiered) {
  describe(`${id}: difficulty contract`, () => {
    const itOfAMenu = it.skipIf(oneTierFixtures.has(id));

    itOfAMenu("offers a readable menu of at least two distinct tiers", () => {
      // The tier list has one copy, so it cannot disagree with another. What a
      // single list can still get wrong is a menu with one entry (nothing to
      // choose), or two entries a player cannot tell apart.
      expect(tiers.length).toBeGreaterThan(1);
      expect(new Set(tiers).size, `${id}: two tiers share a name`).toBe(tiers.length);
      expect(
        tiers.every((t) => t.trim().length > 0),
        `${id}: a tier has no name`,
      ).toBe(true);
    });

    itOfAMenu("names its tiers from the collection's scale", () => {
      // CONVENTION OVER CONFIGURATION: the name follows the position, so a word
      // means the same rung in every game, and this is what stops it drifting
      // back one port at a time.
      //
      // **No game is exempt.** A game that came to need a name off the scale
      // would earn the exemption from a declaration it makes for its own
      // reasons, never from a roster here.
      //
      // **What this deliberately does NOT check**, stated rather than implied:
      // `search` is read off the game's own top name, so this cannot tell a game
      // that has earned `Unreasonable` from one that merely claims it. That is
      // the Search classification, and `docs/solver-and-generator.md`
      // § "Check, Tactic, Search" records that nothing can check it
      // mechanically — "this rung is a Search" is a judgment about the code. So
      // the guard covers the shape of the list and not the promise its last word
      // makes; do not read a pass here as the promise being kept.
      const search = tiers.at(-1) === "Unreasonable";
      expect(
        tiers,
        `${id}: tier names are not the conventional ${tiers.length}-tier list. ` +
          "Name them so in the description's `tiers` (a game without one: tierNames(n)).",
      ).toEqual(tierNames(tiers.length, { search }));
    });

    it("never names a tier in a preset title that is not that preset's tier", () => {
      // THE COPY NOBODY COUNTED: tier words written by hand in a preset title,
      // where no other test looks: a menu saying "7x7 Normal" for a preset whose
      // tier the Custom dialog calls Easy.
      //
      // **Stated as a prohibition, so it needs no exemption list.** "Every title
      // carries its tier" would be the stronger rule and would need one: Salad's
      // presets name a symbol range instead, and Solo's Killer preset is named for
      // its mode. Both are correct, and a guard whose exceptions are a roster rots
      // the way the roster does. So: a title may say nothing about difficulty, but
      // if it uses one of the collection's difficulty words it must be its own.
      //
      // What this therefore cannot catch: a title naming a tier in words outside
      // the scale ("3x3 Basic").
      // Deriving the titles is what fixed those; this stops the next one that
      // reaches for a real tier word.
      const SCALE = new Set([...tierNames(5), "Unreasonable"]);
      const offenders: string[] = [];
      for (const { title, params } of leafPresets(game)) {
        const own = tiers[tierOf(game, params)];
        for (const word of SCALE) {
          if (word === own) continue;
          if (new RegExp(`\\b${word}\\b`).test(title)) {
            offenders.push(`"${title}" is tier "${own}" but says "${word}"`);
          }
        }
      }
      expect(offenders, `${id}: preset titles disagree with their tiers`).toEqual([]);
    });

    it("round-trips every declared tier through the params codec", () => {
      // Non-vacuous everywhere, unlike the check above: it proves each tier has a
      // distinct encoding, i.e. that a game which gained a rung also extended its
      // `DIFF_CHARS`. Without that, two tiers share a game ID and the board a
      // shared link produces is not the board that was shared.
      const base = firstLeaf(presetMenu(game));
      const seen = new Set<string>();
      for (let tier = 0; tier < tiers.length; tier++) {
        const p = withTier(game, base, tier);
        expect(tierOf(game, p), `${id}: withTier(${tier}) did not read back`).toBe(
          tier,
        );
        const encoded = game.encodeParams(p, true);
        expect(
          tierOf(game, game.decodeParams(encoded)),
          `${id}: tier ${tier} does not survive "${encoded}"`,
        ).toBe(tier);
        expect(
          seen.has(encoded),
          `${id}: tier ${tier} encodes as an earlier tier`,
        ).toBe(false);
        seen.add(encoded);
      }
    });

    it("does not mutate the params it is given", () => {
      const base = firstLeaf(presetMenu(game));
      const before = JSON.stringify(base);
      for (let tier = 0; tier < tiers.length; tier++) withTier(game, base, tier);
      tierOf(game, base);
      expect(JSON.stringify(base)).toBe(before);
    });

    it("either generates every declared tier, or refuses it with a reason", () => {
      // An offered tier that no preset's size can generate is allowed, so long
      // as generation refuses it rather than silently downgrading it. What is
      // *not* allowed is a tier that fails to generate and says nothing about
      // why. A retired tier (`retired` on the difficulty item) is not offered,
      // so it is not one of `tiers` here.
      for (let tier = 0; tier < tiers.length; tier++) {
        const p = paramsForTier({ id, game, contract, tiers }, tier);
        if (p !== null) {
          // Accepted is not generated: deal the board, which the cases below
          // take from the same cache.
          expect(
            () => dealt(game, p),
            `${id}: tier ${tier} ("${tiers[tier]}") is accepted and deals no board`,
          ).not.toThrow();
          continue;
        }
        const refusals = allLeaves(game).map((leaf) =>
          paramsError(game, withTier(game, leaf, tier), true),
        );
        expect(
          refusals.every((r) => typeof r === "string" && r.length > 0),
          `${id}: tier ${tier} ("${tiers[tier]}") generates at no preset and gives no reason`,
        ).toBe(true);
      }
    });

    it("is monotone in its cap", () => {
      // THE PROPERTY THIS WHOLE CONTRACT EXISTS FOR. Generate a real board at each
      // reachable tier, find the lowest cap that solves it, and require every
      // higher cap to solve it too.
      //
      // Seed-deterministic and bounded, never clock-gated (docs/testing.md § "Seed-deterministic, never clock-gated").
      //
      // **One board per tier, and twelve in the slow tier.** A solver that
      // fails at a higher cap on every board fails here on the first; one that
      // fails on 7 of 8 boards escapes one board of a tier 1 time in 8, so of
      // a game's several tiers it nearly always meets one. A failure on fewer
      // boards is the slow tier's to find (`npm run test:slow --
      // src/guards/difficulty-contract.test.ts`), after a change to a solver.
      //
      // The general lesson: *a guard that has never been shown to fail is not
      // known to work*, and sampling is where a cross-game guard silently
      // becomes decorative.
      const boards = seedBudget(1, 12);
      let checked = 0;

      for (let tier = 0; tier < tiers.length; tier++) {
        const p = paramsForTier({ id, game, contract, tiers }, tier);
        if (p === null) continue; // an ungenerable tier; covered by the test above

        for (let seed = 0; seed < boards; seed++) {
          const { desc } = dealt(game, p, seed);
          const solve = cappedSolveFor(contract, p, desc);
          const lowest = lowestSolvingCap(solve, tiers.length);
          checked++;

          expect(
            lowest,
            `${id}: a board generated at tier ${tier} ("${tiers[tier]}", seed ${seed}) solves at no cap`,
          ).not.toBeNull();
          if (lowest === null) continue;

          // A dealt board has an answer, so a cap too low to reach it is
          // stuck, never a proof that the board is inconsistent.
          for (let cap = 0; cap < lowest; cap++) {
            expect(
              solve(cap),
              `${id}: tier ${tier} seed ${seed} solves at cap ${lowest} but is called impossible at cap ${cap}`,
            ).toBe("unsolved");
          }
          for (let cap = lowest; cap < tiers.length; cap++) {
            expect(
              solve(cap),
              `${id}: tier ${tier} seed ${seed} solves at cap ${lowest} but not at cap ${cap}`,
            ).toBe("solved");
          }
        }
      }

      // Per-game instrument guard: a game whose every tier turned out ungenerable
      // would pass the loop above having solved nothing.
      expect(checked, `${id}: no board was generated at any tier`).toBeGreaterThan(0);
    });

    it("deals boards that need the tier the preset claims", () => {
      // THE PROPERTY `engine-difficulty` NAMES: "A difficulty tier binds the
      // board it generates", whose one expression is `engine/contract/difficulty.ts`'s
      // `solvableAtExactlyTier`. This compares the tier a board was *generated*
      // at with the tier it *needs*; the monotonicity test above computes that
      // number and uses it only as a floor.
      //
      // **The rule has two spellings, and this is what makes them meet.** A
      // generator states tier acceptance in its own terms; `solveAtCap` states it
      // again for every cross-game consumer. A game's own tests exercise only the
      // first, so a contract whose cap is *wider* than the tier it names is
      // invisible: a generator that bounds Easy at three arc-consistency passes
      // while its contract runs arc-consistency unbounded grades its Normal
      // boards as Easy-solvable, and every test of that game passes.
      //
      // ON THE KEY, which is the part not to simplify away. This walks **the
      // presets a player can pick**, reading each one's own tier — NOT
      // `paramsForTier`. That helper answers "the cheapest preset valid at this
      // tier", which is a different question and the wrong one here: applying a
      // hard tier to the collection's smallest preset asks something no generator
      // can answer (a 4x4 Solo board cannot be Hard however its params are
      // labeled), and `validateParams` accepting a params record is not evidence a
      // board can carry the tier in it. Keyed that way, this test convicts games
      // whose menus are fine.
      //
      // Cost: the full matrix is too slow for every commit. The gate slice keeps **one preset per
      // declared tier** — tier is the axis the property is about, so a slice that
      // dropped to a single preset would stop measuring it — and the slow tier
      // walks every preset with more seeds.
      const entries = leafPresets(game).filter(
        (e) => typeof tierOf(game, e.params) === "number",
      );
      const walked = SLOW_TESTS_ENABLED
        ? entries
        : entries.filter(
            (e, i) =>
              entries.findIndex(
                (f) => tierOf(game, f.params) === tierOf(game, e.params),
              ) === i,
          );
      const seeds = seedBudget(1, 3);
      let checked = 0;
      let sharedReloaded = false;

      for (const { title, params } of walked) {
        const tier = tierOf(game, params);

        for (let seed = 0; seed < seeds; seed++) {
          const { desc } = dealt(game, params, seed);
          const lowest = lowestSolvingCap(
            cappedSolveFor(contract, params, desc),
            tiers.length,
          );
          checked++;
          expect(
            lowest,
            `${id}: "${title}" claims tier ${tier} ("${tiers[tier]}") but its board needs cap ${lowest}`,
          ).toBe(tier);

          // What the equality above buys a player: a board shared by the id that
          // omits its difficulty loads at the tier it was dealt at, because the
          // midend grades it. Only a board whose short id decodes to some *other*
          // tier can tell grading from the default, and once per game is enough,
          // since the grading is the same call the assertion above just made.
          const shortParams = game.encodeParams(params, false);
          if (
            !sharedReloaded &&
            tierOf(game, game.decodeParams(shortParams)) !== tier
          ) {
            sharedReloaded = true;
            sharedReloads++;
            const me = new Midend(game);
            const shared = `${shortParams}:${desc}`;
            expect(me.newGameFromId(shared), `${id}: ${shared}`).toBeNull();
            expect(
              tierOf(game, game.decodeParams(me.getParams())),
              `${id}: "${title}" shared as ${shared} reloaded at the wrong tier`,
            ).toBe(tier);
          }
        }
      }

      boardsThatBound += checked;
      // Per-game vacuity: a contract whose `tierOf` stopped reporting a number
      // would leave this loop asserting nothing while reporting health. Every
      // tiered game has at least one preset naming a tier, by the menu assertions
      // above.
      expect(checked, `${id}: no preset named a tier to check`).toBeGreaterThan(0);
    });
  });
}

/** How many boards the tier-binding check actually graded, across every game —
 * the sweep-wide half of the vacuity guard. Accumulated by the per-game test
 * above and asserted below, which runs last because it is registered last. */
describe("a game with the search's tiers deals its Unreasonable boards through the engine", () => {
  // The loop, its bound and the test that keeps a board are
  // `dealUnreasonable`'s, and a game with a loop of its own has a second copy
  // of all three. The games are the ones whose contract `searchTiers` made,
  // which is narrower than the tiers' names: a game may name its tiers the
  // same and grade them by a solver of its own.
  const searchTiered = tiered.filter(({ contract }) =>
    answerSearch.isSearchTierContract(contract),
  );

  it("found the games with the search's tiers", () => {
    // A floor and not a count: it fails only where the filter matches nothing.
    expect(searchTiered.length).toBeGreaterThan(5);
    // One of them has a second deduction, or the count is not exercised.
    expect(searchTiered.some(({ tiers }) => tiers.length > 2)).toBe(true);
  });

  // What a params string with no `d` decodes to is the default's tier, and a
  // link written before a game had the search's tiers names a board deduction
  // solves: Easy where the game had no tiers, and its old default where it
  // had some, as Path's Normal.
  it("has a tier below Unreasonable for every such game's default", () => {
    for (const { id, game, tiers } of searchTiered)
      expect(tierOf(game, game.defaultParams()), id).toBeLessThan(tiers.length - 1);
  });

  for (const t of searchTiered) {
    it(`${t.id}: deals an Unreasonable board by dealUnreasonable`, () => {
      const params = paramsForTier(t, t.tiers.length - 1);
      expect(params, `${t.id}: no preset is valid at Unreasonable`).not.toBeNull();
      const deal = vi.spyOn(answerSearch, "dealUnreasonable");
      try {
        dealRare(t.game, params, randomNew(`${t.id}: engine deal`));
        expect(deal).toHaveBeenCalled();
      } finally {
        deal.mockRestore();
      }
    });
  }
});

let boardsThatBound = 0;

/** How many games reloaded a shared board whose short id decodes to a tier
 * other than its own, the only case that tells grading from the default. */
let sharedReloads = 0;

describe("the tier-binding sweep", () => {
  itOverWholeSweep("reloaded shared boards in enough games to mean something", () => {
    // Most tiered games omit the difficulty from the id they share, so most
    // should reach the reload above; a floor well under that count fails only
    // when the reload stopped happening at all.
    expect(sharedReloads).toBeGreaterThan(10);
  });

  itOverWholeSweep("graded enough boards to mean something", () => {
    // The floor separates "working" from "enumerating nothing" and is set well
    // below the gate slice's true count, so it is not a ratchet a legitimate change has to bump. A structural change
    // that shrank the walk — a `tierOf` returning undefined, a presets menu
    // flattening — fails here instead of quietly measuring less and passing.
    expect(boardsThatBound).toBeGreaterThan(50);
  });
});
