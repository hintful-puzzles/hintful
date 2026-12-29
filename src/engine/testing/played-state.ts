/**
 * Whether a state is the same once written as a save holds it
 * (`contract/played.ts`) and read back.
 *
 * Dev/test-only; never imported by production code.
 */

import { expect } from "vitest";
import { modeField } from "../fill/state.ts";
import { sameValue } from "../midend/same-value.ts";
import type { AnyMidend } from "./broad-play.ts";
import type { AnyGame } from "./enrollment.ts";

/** What a state holds of its last move alone, which a position leaves out: a
 * death (`fill/played.ts`), a turn or a slide to animate, and the piece a
 * journey in a row carries. */
const PASSING: Readonly<Record<string, unknown>> = {
  dead: null,
  carried: null,
  slid: null,
  block: null,
  via: [],
};

function settled(state: unknown): unknown {
  const s = { ...(state as Record<string, unknown>) };
  for (const [field, none] of Object.entries(PASSING)) if (field in s) s[field] = none;
  const turned = s[modeField("turning")];
  if (turned !== undefined)
    s[modeField("turning")] = { ...(turned as object), spun: null };
  return s;
}

/** Expect `state`, of the board `m` has in play, back whole from what a save
 * would hold of it. */
export function expectReadBack(game: AnyGame, m: AnyMidend, state: unknown): void {
  const desc = game.deal.supersededDesc?.(state) ?? m["startDesc"];
  const dealt = game.newState(m["boardParams"], desc);
  const played = JSON.parse(JSON.stringify(game.played.write(dealt, state)));
  const back = game.played.read(dealt, played);
  if (!sameValue(settled(back), settled(state)))
    expect(settled(back)).toEqual(settled(state));
  expect(game.played.write(dealt, back)).toEqual(played);
}
