/**
 * **Params encodings are a promise to players, and this is where the promise is
 * kept.**
 *
 * A game's params appear inside every shared game ID, so changing how a game
 * encodes them silently invalidates every link anyone has ever shared of it.
 * The `engine-params` spec asks for an assertion and not policy alone ("Encoded
 * params are byte-stable, and the guard is derived"), and this file is it.
 * `upstream-descs.test.ts` holds that upstream's game IDs load, not that this
 * app's own encodings stay put, so without this a codec could be rewritten
 * with the whole suite green.
 *
 * Two guarantees, and they do different jobs:
 *
 * 1. **Encode and decode are mutual inverses**, for every case of every game.
 *    This is a property, not a fixture — it stays true when a preset is added
 *    and it cannot be re-baselined by a careless `vitest -u`. It is asserted
 *    of every registered game with no exemption roster, and of the params
 *    the menu offers it is asserted on the decoded record itself.
 * 2. **The recorded encodings do not move**, as a per-game snapshot. This is
 *    the fixture, and it is the one that makes replacing a codec safe: a
 *    derived codec that produces a different string for any reachable params is
 *    a compatibility break, and it shows up here as a reviewable text diff
 *    rather than as a broken link in a player's chat history.
 *
 * The corpus is derived — see `testing/params-corpus.ts` for where the cases
 * come from and why the perturbed ones are deliberately invalid.
 */

import { describe, expect, it } from "vitest";
import { putOnByRuleset } from "../engine/game-id/only.ts";
import {
  REGISTERED_GAME_COUNT,
  REGISTERED_GAMES,
} from "../engine/testing/enrollment.ts";
import { paramsCorpus } from "../engine/testing/params-corpus.ts";

/** Every game's corpus, computed once. */
const CORPUS = REGISTERED_GAMES.map(
  ([id, game]) => [id, game, paramsCorpus(game)] as const,
);

describe("params corpus", () => {
  it("covers every registered game", () => {
    expect(REGISTERED_GAME_COUNT).toBeGreaterThanOrEqual(57);
  });

  it("draws enough cases from each game to be worth asserting", () => {
    // The vacuity guard this repo owes every derived sweep: a corpus that
    // silently found nothing — an unpopulated registry, a game's `menu` that
    // named no boards — would leave every assertion below passing over
    // nothing and reporting health.
    const total = CORPUS.reduce((n, [, , cases]) => n + cases.length, 0);
    expect(total).toBeGreaterThanOrEqual(600);
    for (const [id, , cases] of CORPUS) {
      expect(`${id}:${cases.length >= 3}`).toBe(`${id}:true`);
    }
  });
});

describe("encodeParams and decodeParams are mutual inverses", () => {
  for (const [id, game, cases] of CORPUS) {
    it(id, () => {
      for (const c of cases) {
        // A checkbox the ruleset has always on is read on whether or not the
        // string says so, so a case with it off is of no board.
        const said = putOnByRuleset(game.paramConfig, structuredClone(c.params));
        const full = game.encodeParams(said, true);
        const reencoded = game.encodeParams(game.decodeParams(full), true);
        // Compared through the encoding rather than by deep-equaling the two
        // params records: a record may legitimately carry fields the codec does
        // not round-trip (a derived default, a coupled array), and the string
        // is what a shared game ID actually contains.
        expect(`${c.label} ${reencoded}`).toBe(`${c.label} ${full}`);
      }
    });
  }
});

/**
 * The params a player can choose from the menu read back from their game ID as
 * the very record they were. The encoding comparison above passes a codec that
 * writes a field neither way; this one fails it wherever the decoder's default
 * is not what the menu offered. The perturbed cases are left out: they need
 * not be valid, and a field the codec leaves alone may depend on another.
 */
describe("a menu's params decode from their game ID unchanged", () => {
  const offered = (label: string): boolean =>
    label === "default" || label.startsWith("preset:") || label.startsWith("tier:");
  for (const [id, game, cases] of CORPUS) {
    it(id, () => {
      for (const c of cases.filter((c) => offered(c.label))) {
        const full = game.encodeParams(c.params, true);
        expect(game.decodeParams(full), `${c.label} ${full}`).toEqual(c.params);
      }
    });
  }
});

describe("encoded params are byte-stable", () => {
  for (const [id, game, cases] of CORPUS) {
    it(id, () => {
      const table = cases.map((c) => {
        const full = game.encodeParams(c.params, true);
        const brief = game.encodeParams(c.params, false);
        return `${c.label}  full=${full}${brief === full ? "" : `  brief=${brief}`}`;
      });
      // Re-baselining this snapshot is a **compatibility decision**, not a
      // formatting one: every line that moves is a shared game ID that stops
      // resolving to the board it named. `vitest -u` here needs the owner's
      // say-so, per docs/doctrine.md ("Nothing is sacred": player- and data-visible
      // changes are proposed, not just done).
      expect(table.join("\n")).toMatchSnapshot();
    });
  }
});
