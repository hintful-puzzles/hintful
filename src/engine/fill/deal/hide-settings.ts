/**
 * What a board's hide hides, as the deal and the params say: the kinds, the
 * symmetry its hiding keeps, and the kinds it hides whole. Every runner of
 * the deal reads them, and so does a build that lays its `first` cells.
 */

import { within } from "../../game-id/settings/bounds.ts";
import { choiceOf } from "../../game-id/settings/choice.ts";
import { isOn } from "../../game-id/settings/settings.ts";
import { isUnder } from "../../game-id/settings/under.ts";
import type { Symmetry } from "../../generate/symmetry.ts";
import type { Clues } from "../board.ts";
import type { FillDeal, FillParams } from "../game-id.ts";
import { symmetricOf } from "../params/settings.ts";

export interface HideSettings<C> {
  /** The kinds hidden, in the deal's order. */
  readonly kinds: readonly string[];
  /** The first of them, the one a symmetric hide hides. */
  readonly kind: keyof C | null;
  readonly symmetry: Symmetry;
  /** Whether the hidden kind is added rather than hidden (its `added`). */
  readonly added: boolean;
  /** The hidden kinds this board hides whole (their `whole`). */
  readonly whole: readonly string[];
  /** The lowest tier the board's rulesets take (a choice's `tiers`), which
   * the hide hides from. */
  readonly lowest: number;
}

export function hideSettingsOf<C extends Clues<C>>(
  deal: FillDeal,
  p: FillParams,
  variations: readonly string[],
): HideSettings<C> {
  const kinds = hiddenKinds(deal, p, variations);
  const kind = (kinds.length === 0 ? null : kinds[0]) as keyof C | null;
  const symmetry = symmetricOf(deal, p);
  if (kinds.length > 1 && symmetry !== "none")
    throw new Error("deal: a symmetric hide is of one kind");
  const whole = kinds.filter((k) => {
    const h = deal.hide?.find((x) => x.kind === k)?.whole;
    return (
      h !== undefined &&
      p.diff < h.below &&
      (h.with === undefined || isUnder(deal, p, variations, { with: h.with })) &&
      (h.ruleset === undefined ||
        isUnder(deal, p, variations, { ruleset: h.ruleset })) &&
      within(h.bounds, p)
    );
  });
  let lowest = 0;
  for (const s of deal.settings)
    if (s.kind === "choice")
      lowest = Math.max(lowest, s.choices[choiceOf(s, p)]?.tiers?.[0] ?? 0);
  const added = deal.hide?.some((h) => h.added === true && h.kind === kind) === true;
  return { kinds, kind, symmetry, added, whole, lowest };
}

/** The kinds the deal hides on a board of `p` with `variations` on
 * (`deal.hide`), but one kept whole below its tier (`from`), under a flag `p`
 * has off (`when`) or off its ruleset or variation (`under`). */
export const hiddenKinds = (
  deal: FillDeal,
  p: FillParams,
  variations: readonly string[],
): readonly string[] =>
  (deal.hide ?? [])
    .filter(
      (h) =>
        p.diff >= (h.from ?? 0) &&
        (h.when === undefined || isOn(deal, p, h.when)) &&
        (h.under === undefined || isUnder(deal, p, variations, h.under)),
    )
    .map((h) => h.kind);
