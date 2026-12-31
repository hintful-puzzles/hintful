/** A planning game's start of a board of pieces that its ruleset, a size of the
 * board, chooses: carved, or scattered. */

import { type Carve, carveKind } from "./carve.ts";
import { type Scatter, scatteredStart } from "./scatter.ts";
import type { StartKind } from "./start.ts";

/** How the deal makes the start under each value of the size `by`, the
 * ruleset's, from `from` up. */
export interface RulesetStarts {
  readonly by: string;
  readonly from: number;
  readonly starts: readonly (Carve | Scatter)[];
}

export const rulesetKind: StartKind<RulesetStarts> = {
  deal({ by, from, starts }, d) {
    const { module, p, sp, rng, rulesWith } = d;
    const own = starts[(p.sizes?.[by] ?? from) - from];
    if ("carve" in own) return carveKind.deal(own, d);
    const on = { rules: rulesWith(), easier: rulesWith({ [by]: own.harder }) };
    return { position: scatteredStart(own, module.play, p, on, sp, rng) };
  },
  room: null,
  tiers: null,
  finish: null,
};
