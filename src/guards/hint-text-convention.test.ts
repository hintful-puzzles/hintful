/**
 * Every hint that speaks states its sentences in its description
 * (docs/hints.md § "The sentences live in the description").
 *
 * **Both populations are derived.** The games are the registry's hinting games
 * (`HINT_GAMES`), split by whether a hint on a real board says anything — which
 * is how a game whose steps carried no words would be excused without a ledger. The
 * stated games are whichever compiled modules state words. Each side is asserted
 * against the other, so a speaking game without stated words fails, and so do
 * words left behind by a game whose hint stopped speaking.
 */

import { describe, expect, it } from "vitest";
import { dealt } from "../engine/testing/dealt.ts";
import { gatePresets, HINT_GAMES } from "../engine/testing/hint-games.ts";

/** Game ids whose description states its sentences: a compiled module with a
 * non-empty `STATED` (a technique's words), `STEPS` (a planner's kinds of
 * step) or a probed kind's `suggests` (a suggested row's). The hint already
 * loads these modules, so reading them here costs nothing. */
const STATED_GAMES = new Set(
  Object.entries(
    import.meta.glob<Record<string, object>>("../generated/games/*/*.compiled.ts", {
      eager: true,
    }),
  )
    .filter(
      ([, m]) =>
        ["STATED", "STEPS"].some(
          (name) => name in m && Object.keys(m[name]).length > 0,
        ) ||
        "suggests" in (m["probed"] ?? {}) ||
        "cards" in (m["play"] ?? {}),
    )
    .map(([p]) => p.split("/").at(-2) ?? ""),
);

const SEEDS = [0, 1, 2];

/**
 * Does this game's hint put words on screen? One speaking step on any board of
 * the gate slice settles it.
 *
 * **The widening is almost free here, and it is not symmetric.** This returns
 * on the first speaking step, so a game that speaks costs what it always cost —
 * one board — and only a *silent* game walks the whole slice, which is the case
 * the answer has to be right about. Reading the easiest preset alone could
 * call a game silent on the
 * strength of a board with no deduction to narrate, and then refuse the words
 * its description states.
 */
function speaks(id: string): boolean {
  const game = HINT_GAMES.find(([g]) => g === id)?.[1];
  if (!game) return false;
  for (const { params } of gatePresets(game)) {
    for (const seed of SEEDS) {
      let board: { desc: string; aux?: string };
      try {
        board = dealt(game, params, seed);
      } catch {
        continue;
      }
      const { desc, aux } = board;
      const res = game.hint.plan(game.newState(params, desc), aux);
      if (res?.ok && res.steps.some((s) => s.explanation !== "")) return true;
    }
  }
  return false;
}

describe("hint sentences live in the description", () => {
  it("found the games that state words, each a hinting game", () => {
    // Vacuity: a glob that found nothing would leave every case below asking a
    // hint to be silent. A case holds its game to speaking where it is here.
    expect(
      STATED_GAMES.size,
      "the glob found almost no stated description",
    ).toBeGreaterThan(25);
    const hinting = HINT_GAMES.map(([id]) => id);
    expect(
      [...STATED_GAMES].filter((id) => !hinting.includes(id)),
      "these games state words, but have no hint",
    ).toEqual([]);
  });

  for (const [id] of HINT_GAMES)
    it(`${id}: its description states words exactly where its hint speaks`, () => {
      const stated = STATED_GAMES.has(id);
      expect(
        speaks(id),
        stated
          ? "it states words, but its hint says nothing"
          : "its hint speaks, but its description states no words",
      ).toBe(stated);
    });
});
