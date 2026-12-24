/**
 * The settings a fill game's params give: of a kind any board may have
 * (`game-id/settings/`), or of one only a fill deal can use, a module of this
 * folder and a line of {@link FILL_KINDS}; and what the deal reads off them.
 */

import type {
  SettingContext,
  SettingIn,
  SettingKind,
} from "../../game-id/settings/setting.ts";
import {
  SETTING_KINDS,
  settingRefusal,
  sizeChoices,
  symmetryOf,
} from "../../game-id/settings/settings.ts";
import type { Symmetry } from "../../generate/symmetry.ts";
import type { FillDeal, FillParams } from "../game-id.ts";
import { blocks, blocksRefusal } from "./blocks.ts";
import { code } from "./code.ts";
import { range, rangeRefusal } from "./range.ts";
import { set, setRefusal } from "./set.ts";
import { span, spanRefusal } from "./span.ts";
import { tally, tallyRefusal } from "./tally.ts";

/** Every kind of setting a fill game may have, by its `kind`. */
const FILL_KINDS = { ...SETTING_KINDS, code, set, tally, blocks, span, range } as const;

/** A setting the params give: an entry of the deal's `settings`. */
export type FillSetting = SettingIn<typeof FILL_KINDS>;

/** The kind of setting `s` is. */
export const kindOf = (s: FillSetting): SettingKind<FillSetting> =>
  // `s.kind` names the kind whose entry `s` is.
  FILL_KINDS[s.kind] as SettingKind<FillSetting>;

/** Why board `p` cannot have setting `s` as it is, or `null`, as
 * `settingRefusal` says it of the kinds any board may have. Each refusal is
 * called by its name, so the refusal scan reads its sentences. */
export function fillSettingRefusal(
  s: FillSetting,
  p: FillParams,
  full: boolean,
  cx: SettingContext,
): string | null {
  switch (s.kind) {
    // The settings it writes are refused as theirs.
    case "code":
      return null;
    case "set":
      return setRefusal(s, p, full);
    case "tally":
      return tallyRefusal(s, p, full, cx);
    case "blocks":
      return blocksRefusal(s, p);
    case "span":
      return spanRefusal(s, p);
    case "range":
      return rangeRefusal(s, p, full);
    default:
      return settingRefusal(s, p, full, cx);
  }
}

/** Whether setting `s` sizes the board, standing in the place of its width
 * and height. */
export const sizesGrid = (s: FillSetting): boolean =>
  s.kind === "blocks" || s.kind === "span";

/** The symmetry the clues a deal of board `p` leaves keep: `none` where it
 * keeps none. */
export const symmetricOf = (deal: FillDeal, p: FillParams): Symmetry => {
  const s = deal.symmetric;
  if (s === undefined) return "none";
  return typeof s === "string" ? s : symmetryOf(deal, p, s.option);
};

/** The clue kinds a board of the sizes `sizes` with `variations` on is not
 * dealt: each a ruleset names (`Choice.deals`) and the board's does not, and
 * each of a modifier that is off (`FillDeal.variationKinds`). A size `sizes`
 * lacks is its default. */
export function offKinds(
  deal: FillDeal,
  sizes: Readonly<Record<string, number>>,
  variations: readonly string[],
): ReadonlySet<string> {
  const off = new Set(
    Object.entries(deal.variationKinds ?? {}).flatMap(([kind, by]) =>
      variations.includes(by) ? [] : [kind],
    ),
  );
  for (const s of sizeChoices(deal)) {
    const on = s.choices[(sizes[s.id] ?? s.from + s.default) - s.from]?.deals ?? [];
    for (const c of s.choices)
      for (const k of c.deals ?? []) if (!on.includes(k)) off.add(k);
  }
  return off;
}
